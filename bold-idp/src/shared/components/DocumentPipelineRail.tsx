import { workflowStages, type WorkflowStage } from '@/services/mockData';

export function DocumentPipelineRail({ currentStage }: { currentStage: WorkflowStage | string }) {
  const activeIndex = workflowStages.indexOf(currentStage as WorkflowStage);

  return (
    <div className="card pipeline-rail">
      <h2>Document Lifecycle</h2>
      <div className="flow" aria-label="Document pipeline stages">
        {workflowStages.flatMap((stage, index) => {
          const isActive = index === activeIndex;
          const isComplete = activeIndex >= 0 && index < activeIndex;
          const isPending = !(isComplete || isActive || activeIndex < 0);

          const stageButton = (
            <button
              key={`stage-${stage}`}
              type="button"
              className={`stage${isActive ? ' stage--active' : ''}${isPending ? ' stage--pending' : ''}`}
              aria-pressed={isActive}
              aria-label={`${stage}${isActive ? ' current stage' : ''}`}
            >
              <b>{index + 1}</b>
              <span>{stage}</span>
            </button>
          );

          if (index < workflowStages.length - 1) {
            return [stageButton, <span key={`arrow-${stage}`} className="arrow">›</span>];
          }

          return [stageButton];
        })}
      </div>
    </div>
  );
}
