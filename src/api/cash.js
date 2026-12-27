import axios from './axios';

export const getCashBalance = () => axios.get('/store/cash/balance');
export const getCashDailyReport = (params) => axios.get('/store/cash/daily-report', { params });
export const getCashTransactions = (params) => axios.get('/store/cash/transactions', { params });
export const getCashSummary = (params = {}) => axios.get('/store/cash/summary', { params });
export const setOpeningBalance = (data) => axios.post('/store/cash/opening-balance', data);
export const createCashTransaction = (data) => axios.post('/store/cash/transactions', data);
export const deleteCashTransaction = (id) => axios.delete(`/store/cash/transactions/${id}`);