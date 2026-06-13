import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3010';

export const positionService = {
    getInterviewFlowByPosition: async (positionId) => {
        try {
            const response = await axios.get(
                `${API_BASE_URL}/position/${positionId}/interviewflow`
            );
            return response.data;
        } catch (error) {
            console.error('Error fetching interview flow:', error);
            throw error;
        }
    },

    getCandidatesByPosition: async (positionId) => {
        try {
            const response = await axios.get(
                `${API_BASE_URL}/position/${positionId}/candidates`
            );
            return response.data;
        } catch (error) {
            console.error('Error fetching candidates by position:', error);
            throw error;
        }
    },
};
