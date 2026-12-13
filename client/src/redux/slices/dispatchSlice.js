import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchInitialNetwork = createAsyncThunk(
  'dispatch/fetchInitialNetwork',
  async () => {
    const [hospRes, ambRes, emgRes] = await Promise.all([
      api.get('/hospitals'),
      api.get('/ambulances'),
      api.get('/emergencies')
    ]);
    return {
      hospitals: hospRes.data.hospitals || [],
      ambulances: ambRes.data.ambulances || [],
      emergencies: emgRes.data.emergencies || []
    };
  }
);

export const fetchNearbyHospitals = createAsyncThunk(
  'dispatch/fetchNearbyHospitals',
  async ({ lat, lng, bedType, radiusKm, onlyAvailable }) => {
    const { data } = await api.get('/hospitals/nearby', {
      params: { lat, lng, bedType, radiusKm, onlyAvailable }
    });
    return data.hospitals || [];
  }
);

export const dispatchEmergency = createAsyncThunk(
  'dispatch/createEmergency',
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/emergencies', payload);
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Unable to dispatch emergency');
    }
  }
);

const dispatchSlice = createSlice({
  name: 'dispatch',
  initialState: {
    hospitals: [],
    nearbyHospitals: [],
    ambulances: [],
    emergencies: [],
    activeEmergencyId: '',
    preArrivalAlerts: [],
    loading: false,
    error: null
  },
  reducers: {
    setActiveEmergencyId(state, action) {
      state.activeEmergencyId = action.payload;
    },
    upsertHospitalLive(state, action) {
      const updated = action.payload;
      const idx = state.hospitals.findIndex((h) => h.id === updated.id);
      if (idx >= 0) {
        state.hospitals[idx] = { ...state.hospitals[idx], ...updated };
      } else {
        state.hospitals.push(updated);
      }
      const nIdx = state.nearbyHospitals.findIndex((h) => h.id === updated.id);
      if (nIdx >= 0) {
        state.nearbyHospitals[nIdx] = { ...state.nearbyHospitals[nIdx], ...updated };
      }
    },
    upsertAmbulanceLive(state, action) {
      const updated = action.payload;
      const idx = state.ambulances.findIndex((a) => a.id === updated.id);
      if (idx >= 0) {
        state.ambulances[idx] = updated;
      } else {
        state.ambulances.push(updated);
      }
    },
    upsertEmergencyLive(state, action) {
      const updated = action.payload;
      const idx = state.emergencies.findIndex((e) => e.emergencyId === updated.emergencyId);
      if (idx >= 0) {
        state.emergencies[idx] = updated;
      } else {
        state.emergencies.unshift(updated);
      }
    },
    updateEmergencyLocationLive(state, action) {
      const { emergencyId, ambulanceId, coordinates, speedKmh, heading, etaMinutes } = action.payload;
      const amb = state.ambulances.find((a) => a.id === ambulanceId);
      if (amb) {
        amb.location.coordinates = coordinates;
        amb.speedKmh = speedKmh;
        amb.heading = heading;
      }
      const emg = state.emergencies.find((e) => e.emergencyId === emergencyId);
      if (emg && etaMinutes !== undefined) {
        emg.etaMinutes = etaMinutes;
      }
    },
    pushPreArrivalAlert(state, action) {
      const emg = action.payload;
      state.preArrivalAlerts.unshift(emg);
      const idx = state.emergencies.findIndex((e) => e.emergencyId === emg.emergencyId);
      if (idx >= 0) {
        state.emergencies[idx] = emg;
      }
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchInitialNetwork.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchInitialNetwork.fulfilled, (state, action) => {
        state.loading = false;
        state.hospitals = action.payload.hospitals;
        state.ambulances = action.payload.ambulances;
        state.emergencies = action.payload.emergencies;
      })
      .addCase(fetchNearbyHospitals.fulfilled, (state, action) => {
        state.nearbyHospitals = action.payload;
      })
      .addCase(dispatchEmergency.fulfilled, (state, action) => {
        const { emergency, hospital, ambulance } = action.payload;
        if (emergency) {
          const exists = state.emergencies.some((e) => e.emergencyId === emergency.emergencyId);
          if (!exists) state.emergencies.unshift(emergency);
          state.activeEmergencyId = emergency.emergencyId;
        }
        if (hospital) {
          const idx = state.hospitals.findIndex((h) => h.id === hospital.id);
          if (idx >= 0) state.hospitals[idx] = hospital;
        }
        if (ambulance) {
          const idx = state.ambulances.findIndex((a) => a.id === ambulance.id);
          if (idx >= 0) state.ambulances[idx] = ambulance;
        }
      });
  }
});

export const {
  setActiveEmergencyId,
  upsertHospitalLive,
  upsertAmbulanceLive,
  upsertEmergencyLive,
  updateEmergencyLocationLive,
  pushPreArrivalAlert
} = dispatchSlice.actions;

export default dispatchSlice.reducer;
