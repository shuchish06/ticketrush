import { supabase } from './supabase';
import { apiClient } from './apiClient';

export const authService = {
  async signup(email, password, displayName) {
    // 1. Check existing user state via backend before triggering Supabase Auth
    const statusRes = await apiClient.post('/auth/check-status', { email });

    // Case 1: User already exists and is verified
    if (statusRes.status === 'verified') {
      return {
        status: 'verified',
        message: 'User already exists, please log in to your account.',
      };
    }

    // Case 2: User already exists but is not verified
    if (statusRes.status === 'unverified') {
      return {
        status: 'unverified',
        message: 'Confirmation email already sent, please check your inbox.',
      };
    }

    // Case 3: Genuinely new signup (not found)
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName },
      },
    });

    if (error) throw new Error(error.message);

    return {
      status: 'created',
      needsConfirmation: !data.session,
      message: 'Check your email to confirm your account.',
      session: data.session,
    };
  },

  async login(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw new Error(error.message);

    return data;
  },

  async logout() {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
  },
};
