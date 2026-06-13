import {
    InterviewStep,
    CandidateInPosition,
    ColumnData,
    KanbanBoardData,
} from '../types/position';

export function formatAverageScore(score: number): string {
    if (score === 0) return 'No score yet';
    if (Number.isInteger(score)) return `Score: ${score}`;
    return `Score: ${score.toFixed(1)}`;
}

export function buildKanbanColumns(
    steps: InterviewStep[],
    candidates: CandidateInPosition[]
): KanbanBoardData {
    const sortedSteps = [...steps].sort(
        (a, b) => a.orderIndex - b.orderIndex || a.id - b.id
    );

    const stepNames = new Set(sortedSteps.map((s) => s.name));
    const unassigned: CandidateInPosition[] = [];

    const columns: ColumnData[] = sortedSteps.map((step) => ({
        step,
        candidates: candidates.filter(
            (c) => c.currentInterviewStep === step.name
        ),
    }));

    candidates.forEach((c) => {
        if (!stepNames.has(c.currentInterviewStep)) {
            console.warn(
                `Unassigned candidate: ${c.fullName} (step: "${c.currentInterviewStep}")`
            );
            unassigned.push(c);
        }
    });

    return { columns, unassigned };
}

export function parseDndIds(result: {
    draggableId: string;
    source: { droppableId: string };
    destination: { droppableId: string };
}) {
    return {
        applicationId: parseInt(result.draggableId.replace('application-', ''), 10),
        sourceStepId: parseInt(result.source.droppableId.replace('column-', ''), 10),
        destStepId: parseInt(result.destination.droppableId.replace('column-', ''), 10),
    };
}

export function reorderCandidatesInStep(
    candidates: CandidateInPosition[],
    stepName: string,
    sourceIndex: number,
    destIndex: number
): CandidateInPosition[] {
    const stepCandidates = candidates.filter((c) => c.currentInterviewStep === stepName);
    const otherCandidates = candidates.filter((c) => c.currentInterviewStep !== stepName);

    const reordered = [...stepCandidates];
    const [removed] = reordered.splice(sourceIndex, 1);
    reordered.splice(destIndex, 0, removed);

    return [...otherCandidates, ...reordered];
}

export function updateCandidateStep(
    candidates: CandidateInPosition[],
    applicationId: number,
    newStepName: string
): CandidateInPosition[] {
    return candidates.map((c) =>
        c.applicationId === applicationId
            ? { ...c, currentInterviewStep: newStepName }
            : c
    );
}
