import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingBlock from '../components/common/LoadingBlock';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { userService } from '../services/userService';
import '../styles/profile.css';

function PencilIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M4 20h4.2L19.5 8.7a1.8 1.8 0 0 0 0-2.5l-1.7-1.7a1.8 1.8 0 0 0-2.5 0L4 15.8V20z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M13.5 6.5l4 4" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function TickIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M5 12.5l4.2 4.2L19 7.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function ProfilePage() {
  const { profile, loading, refreshProfile, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const nameRef = useRef(null);
  const phoneRef = useRef(null);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [editing, setEditing] = useState(null);
  const [savingField, setSavingField] = useState(null);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (editing === 'name') return;
    setDisplayName(profile?.display_name || '');
  }, [profile, editing]);

  useEffect(() => {
    if (editing === 'phone') return;
    setPhone(profile?.phone || '');
  }, [profile, editing]);

  const canEdit = profile?.role === 'passenger';

  const beginEdit = (field) => {
    setError('');
    if (field === 'name') {
      setPhone(profile?.phone || '');
      setEditing('name');
      requestAnimationFrame(() => nameRef.current?.focus());
      return;
    }
    setDisplayName(profile?.display_name || '');
    setEditing('phone');
    requestAnimationFrame(() => phoneRef.current?.focus());
  };

  const saveField = async (field) => {
    setError('');
    const payload = {};
    if (field === 'name') {
      const nextName = displayName.trim();
      if (!nextName) {
        setError('Name cannot be empty.');
        return;
      }
      payload.display_name = nextName;
    } else {
      payload.phone = phone.trim();
    }

    setSavingField(field);
    try {
      await userService.updateProfile(payload);
      await refreshProfile();
      setEditing(null);
      toast.success({
        title: 'Profile saved',
        message: 'Your personal information has been updated.',
      });
    } catch (err) {
      const msg = err.fields?.length
        ? err.fields.map((item) => item.message).join(' ')
        : err.message || 'Could not save your profile.';
      setError(msg);
      toast.error({
        title: 'Could not save profile',
        message: msg,
      });
    } finally {
      setSavingField(null);
    }
  };

  const onFieldKeyDown = (field) => (event) => {
    if (event.key === 'Enter' && editing === field) {
      event.preventDefault();
      saveField(field);
    }
  };

  const signOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate('/');
    } catch (err) {
      setError(err.message || 'Could not log out.');
      setSigningOut(false);
    }
  };

  const fieldControl = (field) => {
    if (!canEdit) return null;
    const isEditing = editing === field;
    const busy = savingField === field;
    return (
      <button
        type="button"
        className="profile-field__action"
        aria-label={isEditing ? `Save ${field}` : `Edit ${field}`}
        disabled={busy}
        onClick={() => (isEditing ? saveField(field) : beginEdit(field))}
      >
        {isEditing ? <TickIcon /> : <PencilIcon />}
      </button>
    );
  };

  return (
    <>
      <Navbar />
      <main className="profile-page">
        <div className="profile-page__column">
          <h1 className="profile-page__title">Profile</h1>
          <LoadingBlock active={loading && !profile} />
          {profile && (
            <div className="profile-stack">
              <ErrorMessage message={error} />
              <section className="profile-card">
                <label htmlFor="profile-name">Name</label>
                <div className="profile-field">
                  <input
                    id="profile-name"
                    ref={nameRef}
                    type="text"
                    value={displayName}
                    onChange={(event) => setDisplayName(event.target.value)}
                    onKeyDown={onFieldKeyDown('name')}
                    readOnly={!canEdit || editing !== 'name'}
                  />
                  {fieldControl('name')}
                </div>
              </section>
              <section className="profile-card">
                <label htmlFor="profile-phone">Phone</label>
                <div className="profile-field">
                  <input
                    id="profile-phone"
                    ref={phoneRef}
                    type="text"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    onKeyDown={onFieldKeyDown('phone')}
                    readOnly={!canEdit || editing !== 'phone'}
                  />
                  {fieldControl('phone')}
                </div>
              </section>
              {!canEdit && (
                <p className="profile-card__note">
                  Name and phone can be changed on a passenger account.
                </p>
              )}
              <section className="profile-card">
                <label htmlFor="profile-email">Email</label>
                <input id="profile-email" type="email" value={profile.email || ''} readOnly />
              </section>
              <section className="profile-card">
                <label htmlFor="profile-role">Role</label>
                <input id="profile-role" type="text" value={profile.role || ''} readOnly />
              </section>
              <section className="profile-card">
                <h2 className="profile-card__heading">Account</h2>
                <button
                  type="button"
                  className="profile-logout"
                  onClick={signOut}
                  disabled={signingOut}
                >
                  {signingOut ? 'Logging out…' : 'Logout'}
                </button>
              </section>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
