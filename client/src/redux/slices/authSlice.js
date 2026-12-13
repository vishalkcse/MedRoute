import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import api from '../../services/api';

function readSavedUser() {
  try {
    const raw = localStorage.getItem('mr_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const loginUser = createAsyncThunk(
  'auth/loginUser',
  async (credentials, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/auth/login', credentials);
      localStorage.setItem('mr_token', data.token);
      localStorage.setItem('mr_user', JSON.stringify(data.user));
      return data.user;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Sign in failed');
    }
  }
);

export const registerUser = createAsyncThunk(
  'auth/registerUser',
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/auth/register', payload);
      localStorage.setItem('mr_token', data.token);
      localStorage.setItem('mr_user', JSON.stringify(data.user));
      return data.user;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Registration failed');
    }
  }
);

export const restoreAuthSession = createAsyncThunk(
  'auth/restoreSession',
  async (_, { rejectWithValue }) => {
    const token = localStorage.getItem('mr_token');
    if (!token) return rejectWithValue('No token');
    try {
      const { data } = await api.get('/auth/profile');
      localStorage.setItem('mr_user', JSON.stringify(data.user));
      return data.user;
    } catch {
      localStorage.removeItem('mr_token');
      localStorage.removeItem('mr_user');
      return rejectWithValue('Session expired');
    }
  }
);

const saved = readSavedUser();

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: saved,
    isAuthenticated: Boolean(saved && localStorage.getItem('mr_token')),
    loading: false,
    error: null,
    loginOpen: false
  },
  reducers: {
    openLogin(state) {
      state.loginOpen = true;
      state.error = null;
    },
    closeLogin(state) {
      state.loginOpen = false;
      state.error = null;
    },
    logout(state) {
      localStorage.removeItem('mr_token');
      localStorage.removeItem('mr_user');
      state.user = null;
      state.isAuthenticated = false;
      state.error = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
        state.loginOpen = false;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
        state.loginOpen = false;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(restoreAuthSession.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(restoreAuthSession.rejected, (state) => {
        state.user = null;
        state.isAuthenticated = false;
      });
  }
});

export const { openLogin, closeLogin, logout } = authSlice.actions;
export default authSlice.reducer;
