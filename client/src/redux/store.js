import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import dispatchReducer from './slices/dispatchSlice';

const store = configureStore({
  reducer: {
    auth: authReducer,
    dispatch: dispatchReducer
  }
});

export default store;
