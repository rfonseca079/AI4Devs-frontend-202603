export type InterviewStep = {
    id: number;
    interviewFlowId: number;
    interviewTypeId: number;
    name: string;
    orderIndex: number;
};

export type CandidateInPosition = {
    fullName: string;
    currentInterviewStep: string;
    averageScore: number;
    id: number;
    applicationId: number;
};

export type ColumnData = {
    step: InterviewStep;
    candidates: CandidateInPosition[];
};

export type KanbanBoardData = {
    columns: ColumnData[];
    unassigned: CandidateInPosition[];
};

export type InterviewFlowResponse = {
    interviewFlow: {
        positionName: string;
        interviewFlow: {
            id: number;
            description: string;
            interviewSteps: InterviewStep[];
        };
    };
};
