import { beforeAll, describe, expect, it } from "vitest";
import { newAgent, signupAgent, truncateAll, type Agent } from "./helpers/api";

beforeAll(async () => {
  await truncateAll();
});

const createDeck = async (agent: Agent, name = "JavaScript Basics") => {
  const response = await agent
    .post("/api/decks")
    .send({ name, topic: "Programming", description: "Core JS" });
  return response;
};

const createCard = async (
  agent: Agent,
  deckId: number,
  overrides: Partial<{ front: string; back: string; difficulty: string }> = {},
) => {
  return agent.post("/api/cards").send({
    deckId,
    front: overrides.front ?? "What is a closure?",
    back: overrides.back ?? "A function that captures its lexical scope",
    difficulty: overrides.difficulty ?? "medium",
  });
};

describe("deck CRUD", () => {
  it("creates, lists, reads, updates and deletes a deck", async () => {
    const agent = newAgent();
    await signupAgent(agent);

    const created = await createDeck(agent);
    expect(created.status).toBe(201);
    const deckId = created.body.deck.id;
    expect(typeof deckId).toBe("number");

    const list = await agent.get("/api/decks");
    expect(list.status).toBe(200);
    expect(list.body.decks).toHaveLength(1);
    expect(list.body.decks[0]).toMatchObject({ id: deckId, name: "JavaScript Basics" });

    const detail = await agent.get(`/api/decks/${deckId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.deck.topic).toBe("Programming");

    const updated = await agent
      .put(`/api/decks/${deckId}`)
      .send({ name: "JS Advanced", topic: "Programming" });
    expect(updated.status).toBe(200);
    expect(updated.body.deck.name).toBe("JS Advanced");

    const deleted = await agent.delete(`/api/decks/${deckId}`);
    expect(deleted.status).toBe(200);

    const missing = await agent.get(`/api/decks/${deckId}`);
    expect(missing.status).toBe(404);
  });

  it("validates deck payloads", async () => {
    const agent = newAgent();
    await signupAgent(agent);

    const empty = await agent.post("/api/decks").send({ name: "   " });
    expect(empty.status).toBe(400);
    expect(empty.body.code).toBe("VALIDATION_ERROR");

    const badId = await agent.get("/api/decks/not-a-number");
    expect(badId.status).toBe(400);
    expect(badId.body.code).toBe("VALIDATION_ERROR");
  });

  it("blocks access to another user's deck", async () => {
    const alice = newAgent();
    const bob = newAgent();
    await signupAgent(alice, { email: "alice@example.com" });
    await signupAgent(bob, { email: "bob@example.com" });

    const deck = await createDeck(alice);
    const deckId = deck.body.deck.id;

    const read = await bob.get(`/api/decks/${deckId}`);
    expect(read.status).toBe(403);

    const del = await bob.delete(`/api/decks/${deckId}`);
    expect(del.status).toBe(403);

    const card = await createCard(bob, deckId);
    expect(card.status).toBe(403);
  });
});

describe("card CRUD + SM-2 scheduling", () => {
  it("creates a card due immediately and schedules it with exact SM-2", async () => {
    const agent = newAgent();
    await signupAgent(agent);
    const deck = await createDeck(agent);
    const deckId = deck.body.deck.id;

    const created = await createCard(agent, deckId);
    expect(created.status).toBe(201);
    expect(created.body.card).toMatchObject({
      deckId: String(deckId),
      difficulty: "medium",
      repetitions: 0,
      intervalDays: 0,
    });

    const cardId = Number(created.body.card.id);

    const due = await agent.get(`/api/cards/deck/${deckId}/due`);
    expect(due.status).toBe(200);
    expect(due.body.cards.map((c: any) => Number(c.id))).toContain(cardId);

    // Review 1 (easy) -> repetitions 1, interval 1 day, EF 2.5 + 0.1
    const first = await agent.post(`/api/cards/${cardId}/review`).send({ difficulty: "easy" });
    expect(first.status).toBe(200);
    expect(first.body.card).toMatchObject({
      repetitions: 1,
      intervalDays: 1,
      easeFactor: 2.6,
    });

    // Review 2 (easy) -> repetitions 2, fixed 6-day interval
    const second = await agent.post(`/api/cards/${cardId}/review`).send({ difficulty: "easy" });
    expect(second.body.card).toMatchObject({
      repetitions: 2,
      intervalDays: 6,
      easeFactor: 2.7,
    });

    // Review 3 (easy) -> interval = round(6 * 2.7) = 16 (the old code guessed)
    const third = await agent.post(`/api/cards/${cardId}/review`).send({ difficulty: "easy" });
    expect(third.body.card).toMatchObject({
      repetitions: 3,
      intervalDays: 16,
      easeFactor: 2.8,
    });

    // Review 4 (hard, q=2) -> reps reset, interval 1, EF 2.8 - 0.32 = 2.48
    const fourth = await agent.post(`/api/cards/${cardId}/review`).send({ difficulty: "hard" });
    expect(fourth.body.card).toMatchObject({
      repetitions: 0,
      intervalDays: 1,
      easeFactor: 2.48,
    });

    // Card is no longer due (next_review moved into the future).
    const dueAfter = await agent.get(`/api/cards/deck/${deckId}/due`);
    expect(dueAfter.body.cards.map((c: any) => Number(c.id))).not.toContain(cardId);
  });

  it("updates and deletes cards", async () => {
    const agent = newAgent();
    await signupAgent(agent);
    const deckId = (await createDeck(agent)).body.deck.id;
    const cardId = Number((await createCard(agent, deckId)).body.card.id);

    const updated = await agent
      .put(`/api/cards/${cardId}`)
      .send({ front: "Updated front", back: "Updated back", difficulty: "hard" });
    expect(updated.status).toBe(200);
    expect(updated.body.card).toMatchObject({
      front: "Updated front",
      difficulty: "hard",
    });

    const list = await agent.get(`/api/cards/deck/${deckId}`);
    expect(list.body.cards).toHaveLength(1);

    const deleted = await agent.delete(`/api/cards/${cardId}`);
    expect(deleted.status).toBe(200);

    const afterDelete = await agent.get(`/api/cards/deck/${deckId}`);
    expect(afterDelete.body.cards).toHaveLength(0);
  });

  it("records a study session and updates the streak", async () => {
    const agent = newAgent();
    await signupAgent(agent);
    const deckId = (await createDeck(agent)).body.deck.id;
    await createCard(agent, deckId);

    const session = await agent
      .post("/api/sessions")
      .send({ deckId, correctAnswers: 1, totalCards: 1 });
    expect(session.status).toBe(201);
    expect(session.body.streak).toBe(1);

    const stats = await agent.get("/api/sessions/stats");
    expect(stats.status).toBe(200);
    expect(stats.body.stats).toMatchObject({
      streak: 1,
      totalCards: 1,
      studiedToday: 1,
    });
  });

  it("rejects an invalid review difficulty", async () => {
    const agent = newAgent();
    await signupAgent(agent);
    const deckId = (await createDeck(agent)).body.deck.id;
    const cardId = Number((await createCard(agent, deckId)).body.card.id);

    const response = await agent
      .post(`/api/cards/${cardId}/review`)
      .send({ difficulty: "impossible" });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
  });
});
