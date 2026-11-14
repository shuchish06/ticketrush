import React, { useEffect, useState } from 'react';
import Navbar from '../components/layout/Navbar';
import PageContainer from '../components/layout/PageContainer';
import Button from '../components/common/Button';
import ErrorMessage from '../components/common/ErrorMessage';
import Notice from '../components/common/Notice';
import LoadingBlock from '../components/common/LoadingBlock';
import { useAuth } from '../hooks/useAuth';
import { userService } from '../services/userService';

export default function ProfilePage() {
  const { profile, loading, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setDisplayName(profile?.display_name || '');
    setPhone(profile?.phone || '');
  }, [profile]);

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await userService.updateProfile({
        display_name: displayName.trim(),
        phone: phone.trim(),
      });
      await refreshProfile();
      setNotice('Profile saved.');
    } catch (err) {
      if (err.fields?.length) {
        setError(err.fields.map((field) => field.message).join(' '));
      } else {
        setError(err.message || 'Could not save your profile.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <PageContainer>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Profile</h1>
          <LoadingBlock active={loading && !profile} />
          {profile && (
            <form onSubmit={save} style={{ maxWidth: '420px' }}>
              <Notice message={notice} />
              <ErrorMessage message={error} />
              <div style={{ marginBottom: '1rem' }}>
                <label htmlFor="profile-name">Name</label>
                <input
                  id="profile-name"
                  type="text"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  required
                />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label htmlFor="profile-phone">Phone</label>
                <input
                  id="profile-phone"
                  type="text"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label htmlFor="profile-email">Email</label>
                <input
                  id="profile-email"
                  type="email"
                  value={profile.email || ''}
                  readOnly
                  style={{ backgroundColor: 'var(--color-surface)' }}
                />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label htmlFor="profile-role">Role</label>
                <input
                  id="profile-role"
                  type="text"
                  value={profile.role || ''}
                  readOnly
                  style={{ backgroundColor: 'var(--color-surface)' }}
                />
              </div>
              <Button type="submit" disabled={saving || profile.role !== 'passenger'}>
                {saving ? 'Saving…' : 'Save'}
              </Button>
              {profile.role !== 'passenger' && (
                <p style={{ color: 'var(--color-muted)', marginTop: '0.75rem' }}>
                  Name and phone can be changed on a passenger account.
                </p>
              )}
            </form>
          )}
        </PageContainer>
      </main>
    </>
  );
}
