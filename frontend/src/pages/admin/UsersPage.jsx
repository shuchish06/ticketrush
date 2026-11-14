import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Navbar from '../../components/layout/Navbar';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';
import LoadingBlock from '../../components/common/LoadingBlock';
import Notice from '../../components/common/Notice';
import Pagination, { PAGE_SIZE } from '../../components/common/Pagination';
import StatusBadge from '../../components/common/StatusBadge';
import { adminService } from '../../services/adminService';
import { useAuth } from '../../hooks/useAuth';

export default function UsersPage() {
  const { profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1'));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [rowError, setRowError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminService.listUsers({ q, page, limit: PAGE_SIZE }));
    } catch (err) {
      setData(null);
      setError(err.message || 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, [q, page]);

  useEffect(() => {
    load();
  }, [load]);

  const search = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    const term = String(new FormData(event.currentTarget).get('q') || '').trim();
    if (term) params.set('q', term);
    setSearchParams(params);
  };

  const changeRole = async (user, role) => {
    if (role === user.role) return;
    setBusyId(user.uid);
    setRowError('');
    setNotice('');
    try {
      await adminService.setUserRole(user.uid, role);
      setNotice(`${user.email || user.uid} is now ${role}.`);
      await load();
    } catch (err) {
      setRowError(err.message || 'Could not change that role.');
    } finally {
      setBusyId('');
    }
  };

  const toggleStatus = async (user) => {
    setBusyId(user.uid);
    setRowError('');
    setNotice('');
    try {
      await adminService.setUserStatus(user.uid, !user.is_active);
      setNotice(`${user.email || user.uid} is now ${user.is_active ? 'disabled' : 'active'}.`);
      await load();
    } catch (err) {
      setRowError(err.message || 'Could not update that account.');
    } finally {
      setBusyId('');
    }
  };

  const items = data?.items || [];

  return (
    <>
      <Navbar />
      <main style={{ flex: 1, paddingTop: '2rem', paddingBottom: '2rem' }}>
        <PageContainer>
          <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Users</h1>
          <form onSubmit={search} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: '1rem' }}>
            <div style={{ flex: '1 1 220px' }}>
              <label htmlFor="user-search">Search</label>
              <input id="user-search" name="q" defaultValue={q} placeholder="Name, email, or id" />
            </div>
            <Button type="submit">Search</Button>
          </form>
          <Notice message={notice} />
          {rowError && <ErrorMessage message={rowError} />}
          {error && <ErrorMessage message={error} onRetry={load} />}
          <LoadingBlock active={loading} />
          {!loading && !error && items.length === 0 && <EmptyState message="No users match this search." />}
          {!loading && items.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['Name', 'Email', 'Status', 'Role', ''].map((heading) => (
                      <th key={heading || 'action'} style={{ textAlign: 'left', padding: '0.5rem', borderBottom: '1px solid var(--color-border)' }}>
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((user) => {
                    const ownRow = user.uid === profile?.uid;
                    return (
                      <tr key={user.uid}>
                        <td style={{ padding: '0.5rem' }}>{user.display_name || '—'}</td>
                        <td style={{ padding: '0.5rem' }}>{user.email}</td>
                        <td style={{ padding: '0.5rem' }}>
                          <StatusBadge>{user.is_active ? 'active' : 'disabled'}</StatusBadge>
                        </td>
                        <td style={{ padding: '0.5rem' }}>
                          <select
                            aria-label={`Role for ${user.email || user.uid}`}
                            value={user.role}
                            disabled={ownRow || busyId === user.uid}
                            onChange={(event) => changeRole(user, event.target.value)}
                          >
                            <option value="passenger">Passenger</option>
                            <option value="admin">Admin</option>
                          </select>
                          {ownRow && (
                            <div style={{ color: 'var(--color-muted)', fontSize: '0.8rem' }}>
                              You cannot change your own role.
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '0.5rem' }}>
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={busyId === user.uid}
                            onClick={() => toggleStatus(user)}
                          >
                            {user.is_active ? 'Disable' : 'Enable'}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <Pagination
                page={data.page || page}
                total={data.total || 0}
                limit={data.limit || PAGE_SIZE}
                onPageChange={(nextPage) => {
                  const params = new URLSearchParams();
                  if (q) params.set('q', q);
                  if (nextPage > 1) params.set('page', String(nextPage));
                  setSearchParams(params);
                }}
              />
            </div>
          )}
        </PageContainer>
      </main>
    </>
  );
}
