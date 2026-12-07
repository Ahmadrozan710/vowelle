import { useCallback, useEffect, useState } from 'react';
import { createEphemeralClient, isSupabaseConfigured, supabase } from '../lib/supabase';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [wedding, setWedding] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const loadUserProfile = useCallback(async (userId) => {
    if (!supabase || !userId) {
      setProfile(null);
      setWedding(null);
      return null;
    }

    const { data: profileData, error } = await supabase
      .from('profiles')
      .select('id, email, full_name, role, wedding_id, created_at')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Error loading profile:', error);
      setProfile(null);
      setWedding(null);
      return null;
    }

    setProfile(profileData);

    if (profileData?.wedding_id) {
      const { data: weddingData } = await supabase
        .from('weddings')
        .select('*')
        .eq('id', profileData.wedding_id)
        .maybeSingle();
      setWedding(weddingData || null);
    } else {
      setWedding(null);
    }

    return profileData;
  }, []);

  useEffect(() => {
    if (!supabase) return;

    let isMounted = true;

    supabase.auth.getSession().then(async ({ data: { session: currentSession } }) => {
      if (!isMounted) return;
      setSession(currentSession);
      if (currentSession?.user) {
        await loadUserProfile(currentSession.user.id);
      }
      if (isMounted) setLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      setSession(nextSession);
      if (nextSession?.user) {
        loadUserProfile(nextSession.user.id).finally(() => {
          if (isMounted) setLoading(false);
        });
      } else {
        setProfile(null);
        setWedding(null);
        setLoading(false);
      }
    });

    return () => {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  const signIn = async (email, password) => {
    if (!supabase) {
      throw new Error('Supabase belum dikonfigurasi pada environment variables.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    const loadedProfile = await loadUserProfile(data.user.id);
    return { session: data.session, profile: loadedProfile };
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setWedding(null);
  };

  /**
   * Memverifikasi password lama melalui klien sementara tanpa menimpa sesi utama,
   * lalu memperbarui password akun yang sedang aktif.
   */
  const changePassword = async (oldPassword, newPassword) => {
    if (!supabase || !session?.user?.email) {
      throw new Error('Sesi pengguna tidak aktif. Silakan masuk kembali.');
    }

    const verifier = createEphemeralClient();
    if (!verifier) {
      throw new Error('Konfigurasi autentikasi belum lengkap.');
    }

    const { error: verifyError } = await verifier.auth.signInWithPassword({
      email: session.user.email,
      password: oldPassword,
    });

    if (verifyError) {
      const code = (verifyError.code || '').toLowerCase();
      const msg = (verifyError.message || '').toLowerCase();
      if (
        code === 'invalid_credentials' ||
        msg.includes('invalid login credentials') ||
        msg.includes('invalid email or password')
      ) {
        const err = new Error('Password lama tidak sesuai.');
        err.code = 'wrong_old_password';
        throw err;
      }
      throw verifyError;
    }

    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (updateError) {
      throw updateError;
    }
  };

  const refreshProfile = async () => {
    if (session?.user?.id) {
      await loadUserProfile(session.user.id);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        wedding,
        loading,
        isConfigured: isSupabaseConfigured,
        signIn,
        signOut,
        changePassword,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
