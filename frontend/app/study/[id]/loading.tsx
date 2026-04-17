import { Skeleton } from '@/components/ui/skeleton'

export default function LoadingStudySession() {
  return (
    <div className="min-h-screen bg-background flex flex-col p-4 md:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto w-full flex-1 flex flex-col">
        <div className="flex items-center gap-4 mb-8">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <div className="flex-1">
             <Skeleton className="h-[10px] w-full rounded-full" />
          </div>
          <Skeleton className="h-6 w-16" />
        </div>
        
        <div className="flex-1 flex items-center justify-center">
           <Skeleton className="w-full max-w-2xl aspect-[3/2] rounded-[32px]" />
        </div>
      </div>
    </div>
  )
}
