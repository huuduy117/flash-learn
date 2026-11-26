import { AppSidebar } from '@/components/app-sidebar'
import { Skeleton } from '@/components/ui/skeleton'

export default function LoadingStudy() {
  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />
      <main className="md:ml-60 p-4 md:p-6 lg:p-8">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="space-y-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>

          <div className="grid gap-4 sm:grid-cols-3 mb-8">
             <Skeleton className="h-[120px] rounded-xl" />
             <Skeleton className="h-[120px] rounded-xl" />
             <Skeleton className="h-[120px] rounded-xl" />
          </div>

          <Skeleton className="h-6 w-40" />

          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}
