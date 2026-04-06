import { KanbanColumn } from './kanban-column'
import type { PipelineWithStagesAndDeals } from '@/services/deal.service'

type Props = {
  pipeline: PipelineWithStagesAndDeals
}

export function KanbanBoard({ pipeline }: Props) {
  return (
    <div className="flex gap-4 overflow-x-auto pb-4 px-6 pt-1 min-h-0">
      {pipeline.stages.map((stage) => (
        <KanbanColumn
          key={stage.id}
          stage={stage}
          stages={pipeline.stages}
        />
      ))}
    </div>
  )
}
