import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DragDropContext, DropResult } from '@hello-pangea/dnd';
import { Container, Button, Spinner, Alert } from 'react-bootstrap';
import { ArrowLeft } from 'react-bootstrap-icons';
import axios from 'axios';
import { positionService } from '../services/positionService';
import { updateCandidateStage } from '../services/candidateService';
import {
    InterviewFlowResponse,
    InterviewStep,
    CandidateInPosition,
} from '../types/position';
import {
    buildKanbanColumns,
    parseDndIds,
    reorderCandidatesInStep,
    updateCandidateStep,
} from '../utils/kanbanUtils';
import KanbanColumn from './KanbanColumn';

type PageStatus = 'idle' | 'loading' | 'success' | 'error';
type BoardStatus = 'idle' | 'loading' | 'success' | 'error';
type ErrorType = 'invalid-id' | 'not-found' | 'server' | null;

const UNASSIGNED_STEP: InterviewStep = {
    id: -1,
    interviewFlowId: 0,
    interviewTypeId: 0,
    name: 'Unassigned',
    orderIndex: 999,
};

const PositionKanban: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const numericId = id ? parseInt(id, 10) : NaN;
    const isValidId = !isNaN(numericId) && numericId > 0;

    const [pageStatus, setPageStatus] = useState<PageStatus>('idle');
    const [boardStatus, setBoardStatus] = useState<BoardStatus>('idle');
    const [errorType, setErrorType] = useState<ErrorType>(null);
    const [positionName, setPositionName] = useState('');
    const [interviewSteps, setInterviewSteps] = useState<InterviewStep[]>([]);
    const [candidates, setCandidates] = useState<CandidateInPosition[]>([]);
    const [updatingApplicationId, setUpdatingApplicationId] = useState<number | null>(
        null
    );
    const [dragError, setDragError] = useState<string | null>(null);

    const { columns, unassigned } = useMemo(
        () => buildKanbanColumns(interviewSteps, candidates),
        [interviewSteps, candidates]
    );

    useEffect(() => {
        if (!isValidId) {
            setPageStatus('error');
            setErrorType('invalid-id');
            return;
        }

        const fetchData = async () => {
            setPageStatus('loading');
            setBoardStatus('loading');
            setErrorType(null);

            try {
                const flowData = (await positionService.getInterviewFlowByPosition(
                    numericId
                )) as InterviewFlowResponse;

                setPositionName(flowData.interviewFlow.positionName);
                setInterviewSteps(
                    flowData.interviewFlow.interviewFlow.interviewSteps
                );
                setPageStatus('success');

                try {
                    const candidatesData =
                        (await positionService.getCandidatesByPosition(
                            numericId
                        )) as CandidateInPosition[];
                    setCandidates(candidatesData);
                    setBoardStatus('success');
                } catch {
                    setBoardStatus('error');
                }
            } catch (error) {
                if (axios.isAxiosError(error) && error.response?.status === 404) {
                    setErrorType('not-found');
                } else {
                    setErrorType('server');
                }
                setPageStatus('error');
                setBoardStatus('error');
            }
        };

        fetchData();
    }, [numericId, isValidId]);

    const handleDragEnd = (result: DropResult) => {
        const { source, destination, draggableId } = result;

        if (!destination) return;

        if (
            source.droppableId === destination.droppableId &&
            source.index === destination.index
        ) {
            return;
        }

        const { applicationId, sourceStepId, destStepId } = parseDndIds({
            draggableId,
            source,
            destination,
        });

        const candidate = candidates.find((c) => c.applicationId === applicationId);
        if (!candidate) return;

        if (destStepId === -1) return;

        const sourceStep = interviewSteps.find((s) => s.id === sourceStepId);
        const destStep = interviewSteps.find((s) => s.id === destStepId);
        if (!destStep) return;

        if (sourceStepId === destStepId && sourceStep) {
            setCandidates((prev) =>
                reorderCandidatesInStep(
                    prev,
                    sourceStep.name,
                    source.index,
                    destination.index
                )
            );
            return;
        }

        const previousCandidates = [...candidates];

        setDragError(null);
        setCandidates((prev) =>
            updateCandidateStep(prev, applicationId, destStep.name)
        );
        setUpdatingApplicationId(applicationId);

        updateCandidateStage(candidate.id, candidate.applicationId, destStepId)
            .then(() => {
                setUpdatingApplicationId(null);
            })
            .catch((error) => {
                console.error('Stage update failed:', error);
                setCandidates(previousCandidates);
                setDragError('Failed to update candidate stage. Please try again.');
                setUpdatingApplicationId(null);
            });
    };

    const showHeader = errorType !== 'invalid-id';
    const isLoading = pageStatus === 'loading' || boardStatus === 'loading';
    const isDragDisabled = updatingApplicationId !== null;

    return (
        <Container className="position-kanban-page mt-4 px-3">
            {showHeader && (
                <div className="d-flex align-items-center gap-2 mb-4 flex-wrap">
                    <Button
                        variant="link"
                        className="p-2 d-flex align-items-center justify-content-center"
                        style={{ minWidth: 44, minHeight: 44 }}
                        aria-label="Back to positions list"
                        onClick={() => navigate('/positions')}
                    >
                        <ArrowLeft size={24} />
                    </Button>
                    {pageStatus === 'success' && (
                        <h1
                            className="position-kanban-title mb-0 flex-grow-1"
                            data-testid="position-title"
                        >
                            {positionName}
                        </h1>
                    )}
                </div>
            )}

            {isLoading && (
                <div className="text-center py-5">
                    <Spinner animation="border" role="status">
                        <span className="visually-hidden">Loading...</span>
                    </Spinner>
                </div>
            )}

            {pageStatus === 'error' && errorType === 'invalid-id' && (
                <Alert variant="warning">Invalid position ID.</Alert>
            )}

            {pageStatus === 'error' && errorType === 'not-found' && (
                <Alert variant="warning">Position not found.</Alert>
            )}

            {pageStatus === 'error' && errorType === 'server' && (
                <Alert variant="danger">
                    Unable to load position. Please try again.
                </Alert>
            )}

            {pageStatus === 'success' && boardStatus === 'error' && (
                <Alert variant="danger">
                    Unable to load candidates. Please try again.
                </Alert>
            )}

            {pageStatus === 'success' && boardStatus === 'success' && (
                <>
                    {dragError && (
                        <Alert
                            variant="danger"
                            dismissible
                            onClose={() => setDragError(null)}
                        >
                            {dragError}
                        </Alert>
                    )}

                    <DragDropContext onDragEnd={handleDragEnd}>
                        <div
                            className="kanban-board d-flex flex-column flex-md-row gap-3 w-100 pb-3"
                            data-testid="kanban-board"
                        >
                            {columns.map(({ step, candidates: colCandidates }) => (
                                <KanbanColumn
                                    key={step.id}
                                    step={step}
                                    candidates={colCandidates}
                                    updatingApplicationId={updatingApplicationId}
                                    isDragDisabled={isDragDisabled}
                                />
                            ))}
                            {unassigned.length > 0 && (
                                <KanbanColumn
                                    key="unassigned"
                                    step={UNASSIGNED_STEP}
                                    candidates={unassigned}
                                    titleOverride="Unassigned"
                                    variant="unassigned"
                                    isDropDisabled={true}
                                    updatingApplicationId={updatingApplicationId}
                                    isDragDisabled={isDragDisabled}
                                />
                            )}
                        </div>
                    </DragDropContext>
                </>
            )}
        </Container>
    );
};

export default PositionKanban;
