import React from 'react';
import { Draggable } from '@hello-pangea/dnd';
import { Card, Spinner } from 'react-bootstrap';
import { CandidateInPosition } from '../types/position';
import { formatAverageScore } from '../utils/kanbanUtils';

type CandidateCardProps = {
    candidate: CandidateInPosition;
    interviewStepId: number;
    index: number;
    isUpdating?: boolean;
    isDragDisabled?: boolean;
    variant?: 'default' | 'unassigned';
};

const CandidateCard: React.FC<CandidateCardProps> = ({
    candidate,
    interviewStepId,
    index,
    isUpdating = false,
    isDragDisabled = false,
    variant = 'default',
}) => (
    <Draggable
        draggableId={`application-${candidate.applicationId}`}
        index={index}
        isDragDisabled={isUpdating || isDragDisabled}
    >
        {(provided, snapshot) => (
            <div
                ref={provided.innerRef}
                {...provided.draggableProps}
                {...provided.dragHandleProps}
                className="kanban-draggable-card"
                style={{
                    ...provided.draggableProps.style,
                    opacity: snapshot.isDragging ? 0.85 : 1,
                }}
            >
                <Card
                    className={`candidate-card shadow-sm mb-2 ${variant === 'unassigned' ? 'border-warning' : ''}`}
                    data-candidate-id={candidate.id}
                    data-application-id={candidate.applicationId}
                    data-step-id={interviewStepId}
                >
                    <Card.Body className="p-3">
                        <Card.Title className="h6 mb-1 d-flex align-items-center">
                            {candidate.fullName}
                            {isUpdating && (
                                <Spinner
                                    animation="border"
                                    size="sm"
                                    className="ms-2"
                                    role="status"
                                >
                                    <span className="visually-hidden">Updating...</span>
                                </Spinner>
                            )}
                        </Card.Title>
                        <small
                            className={
                                candidate.averageScore === 0
                                    ? 'text-muted'
                                    : 'text-secondary'
                            }
                        >
                            {formatAverageScore(candidate.averageScore)}
                        </small>
                    </Card.Body>
                </Card>
            </div>
        )}
    </Draggable>
);

export default CandidateCard;
