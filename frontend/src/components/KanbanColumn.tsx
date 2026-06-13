import React from 'react';
import { Droppable } from '@hello-pangea/dnd';
import { Card, Badge } from 'react-bootstrap';
import { InterviewStep, CandidateInPosition } from '../types/position';
import CandidateCard from './CandidateCard';

type KanbanColumnProps = {
    step: InterviewStep;
    candidates: CandidateInPosition[];
    titleOverride?: string;
    variant?: 'default' | 'unassigned';
    isDropDisabled?: boolean;
    updatingApplicationId?: number | null;
    isDragDisabled?: boolean;
};

const KanbanColumn: React.FC<KanbanColumnProps> = ({
    step,
    candidates,
    titleOverride,
    variant = 'default',
    isDropDisabled = false,
    updatingApplicationId = null,
    isDragDisabled = false,
}) => (
    <Card
        className="kanban-column mb-0 shadow-sm"
        data-step-id={step.id}
    >
        <Card.Header className="d-flex justify-content-between align-items-center py-2 px-3">
            <h3 className="h6 mb-0">{titleOverride ?? step.name}</h3>
            <Badge
                bg={variant === 'unassigned' ? 'warning' : 'secondary'}
                text={variant === 'unassigned' ? 'dark' : undefined}
            >
                {candidates.length}
            </Badge>
        </Card.Header>
        <Droppable
            droppableId={`column-${step.id}`}
            isDropDisabled={isDropDisabled}
        >
            {(provided, snapshot) => (
                <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`kanban-column-body droppable-area p-3 p-md-2 ${
                        snapshot.isDraggingOver ? 'column-drag-over' : ''
                    }`}
                    data-droppable-id={`column-${step.id}`}
                >
                    {candidates.length === 0 && !snapshot.isDraggingOver ? (
                        <div
                            className="text-muted text-center border border-dashed rounded p-3"
                            style={{ borderStyle: 'dashed' }}
                        >
                            No candidates in this stage
                        </div>
                    ) : (
                        candidates.map((candidate, index) => (
                            <CandidateCard
                                key={candidate.applicationId}
                                candidate={candidate}
                                index={index}
                                interviewStepId={step.id}
                                variant={variant}
                                isUpdating={
                                    updatingApplicationId === candidate.applicationId
                                }
                                isDragDisabled={isDragDisabled}
                            />
                        ))
                    )}
                    {provided.placeholder}
                </div>
            )}
        </Droppable>
    </Card>
);

export default KanbanColumn;
