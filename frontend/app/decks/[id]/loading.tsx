import { AppSidebar } from '@/components/app-sidebar'
import { Skeleton } from '@/components/ui/skeleton'

export default function LoadingDeckDetail() {
  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />
      <main className="md:ml-20">
        <div className="p-4 md:p-6 lg:p-8 max-w-4xl mx-auto space-y-8">
          <div className="flex items-center gap-4">
             <Skeleton className="h-10 w-10 rounded-xl" />
             <div className="space-y-2 flex-1">
               <Skeleton className="h-8 w-64" />
               <Skeleton className="h-4 w-32" />
             </div>
          </div>

          <div className="flex gap-4">
            <Skeleton className="h-10 w-32 rounded-xl" />
            <Skeleton className="h-10 w-40 rounded-xl" />
          </div>

          <div className="space-y-4">
            <Skeleton className="h-6 w-32" />
            {[1, 2, 3, 4].map(i => (
               <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}
