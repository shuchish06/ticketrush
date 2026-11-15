import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AdminLayout from '../../components/admin/AdminLayout';
import AdminConfirmDialog from '../../components/admin/AdminConfirmDialog';
import AdminStatusChip from '../../components/admin/AdminStatusChip';
import DataTableCard from '../../components/admin/DataTableCard';
import TablePaginationBar from '../../components/admin/TablePaginationBar';
import {
  tableBodyCellSx,
  tableHeadCellSx,
  tableRowHoverSx,
} from '../../components/admin/adminTableStyles';
import ErrorMessage from '../../components/common/ErrorMessage';
import Notice from '../../components/common/Notice';
import { PAGE_SIZE } from '../../components/common/Pagination';
import { adminService } from '../../services/adminService';
import { useAuth } from '../../hooks/useAuth';
import { surfaceBorderRadius } from '../../theme/surfaceRadius';

const filterPaperSx = () => ({
  borderRadius: surfaceBorderRadius,
  p: 3,
  display: 'flex',
  flexWrap: 'wrap',
  gap: 2,
  alignItems: 'flex-end',
  mb: 3,
});

function userInitial(user) {
  const source = user.display_name || user.email || user.uid || '';
  const letter = String(source).trim().charAt(0);
  return letter ? letter.toUpperCase() : '?';
}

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
  const [pendingRole, setPendingRole] = useState(null);
  const [pendingDisable, setPendingDisable] = useState(null);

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

  const clearSearch = () => setSearchParams(new URLSearchParams());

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

  const confirmRoleChange = async () => {
    if (!pendingRole) return;
    const { user, role } = pendingRole;
    setPendingRole(null);
    await changeRole(user, role);
  };

  const confirmToggleStatus = async () => {
    if (!pendingDisable) return;
    const user = pendingDisable;
    setPendingDisable(null);
    await toggleStatus(user);
  };

  const items = data?.items || [];

  return (
    <AdminLayout>
      <Typography variant="h4" component="h1" fontWeight={700} color="text.primary" sx={{ mb: 3 }}>
        Users
      </Typography>

      <Paper component="form" onSubmit={search} variant="outlined" sx={filterPaperSx}>
        <TextField
          label="Search"
          name="q"
          defaultValue={q}
          placeholder="Name, email, or id"
          sx={{ flex: '1 1 220px', minWidth: 220 }}
        />
        <Button type="submit" variant="contained" size="large" sx={{ minHeight: 56 }}>
          Search
        </Button>
      </Paper>

      <Notice message={notice} />
      {rowError && <ErrorMessage message={rowError} />}
      {error && <ErrorMessage message={error} onRetry={load} />}

      {loading && (
        <Skeleton variant="rounded" height={320} sx={{ borderRadius: surfaceBorderRadius }} />
      )}

      {!loading && !error && items.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
            No users match this search.
          </Typography>
          {q && (
            <Button variant="outlined" onClick={clearSearch}>
              Clear search
            </Button>
          )}
        </Box>
      )}

      {!loading && items.length > 0 && (
        <>
          <DataTableCard aria-label="Users">
            <TableHead>
              <TableRow>
                {['Name', 'Email', 'Status', 'Role', ''].map((heading) => (
                  <TableCell key={heading || 'actions'} component="th" scope="col" sx={tableHeadCellSx}>
                    {heading}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((user) => {
                const ownRow = user.uid === profile?.uid;
                const rowBusy = busyId === user.uid;

                return (
                  <TableRow key={user.uid} sx={tableRowHoverSx}>
                    <TableCell sx={tableBodyCellSx}>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar
                          sx={{
                            width: 36,
                            height: 36,
                            bgcolor: 'secondary.main',
                            color: 'secondary.contrastText',
                            typography: 'subtitle2',
                            fontWeight: 700,
                          }}
                        >
                          {userInitial(user)}
                        </Avatar>
                        <Typography fontWeight={600}>{user.display_name || '—'}</Typography>
                      </Stack>
                    </TableCell>
                    <TableCell sx={tableBodyCellSx}>{user.email}</TableCell>
                    <TableCell sx={tableBodyCellSx}>
                      <AdminStatusChip status={user.is_active ? 'active' : 'disabled'} />
                    </TableCell>
                    <TableCell sx={tableBodyCellSx}>
                      <TextField
                        select
                        size="small"
                        aria-label={`Role for ${user.email || user.uid}`}
                        value={user.role}
                        disabled={ownRow || rowBusy}
                        onChange={(event) => {
                          const role = event.target.value;
                          if (role === user.role) return;
                          setPendingRole({ user, role });
                        }}
                        sx={{ minWidth: 140 }}
                      >
                        <MenuItem value="passenger">Passenger</MenuItem>
                        <MenuItem value="admin">Admin</MenuItem>
                      </TextField>
                      {ownRow && (
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                          You cannot change your own role.
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell sx={tableBodyCellSx}>
                      <Button
                        size="small"
                        variant="outlined"
                        color={user.is_active ? 'error' : 'primary'}
                        disabled={ownRow || rowBusy}
                        onClick={() => setPendingDisable(user)}
                      >
                        {user.is_active ? 'Disable' : 'Enable'}
                      </Button>
                      {ownRow && (
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                          You cannot disable your own account.
                        </Typography>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </DataTableCard>
          <TablePaginationBar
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
        </>
      )}

      <AdminConfirmDialog
        open={Boolean(pendingRole)}
        title="Change this user's role?"
        message={
          pendingRole
            ? `${pendingRole.user.email || pendingRole.user.uid} will become ${pendingRole.role === 'admin' ? 'an admin' : 'a passenger'}.`
            : ''
        }
        confirmLabel="Change role"
        cancelLabel="Keep role"
        busy={Boolean(pendingRole && busyId === pendingRole.user.uid)}
        onConfirm={confirmRoleChange}
        onCancel={() => setPendingRole(null)}
      />
      <AdminConfirmDialog
        open={Boolean(pendingDisable)}
        title={pendingDisable?.is_active ? 'Disable this account?' : 'Enable this account?'}
        message={
          pendingDisable
            ? pendingDisable.is_active
              ? `${pendingDisable.email || pendingDisable.uid} will be signed out and cannot book until re-enabled.`
              : `${pendingDisable.email || pendingDisable.uid} will be able to sign in and book again.`
            : ''
        }
        confirmLabel={pendingDisable?.is_active ? 'Disable account' : 'Enable account'}
        cancelLabel="Keep as is"
        destructive={Boolean(pendingDisable?.is_active)}
        busy={Boolean(pendingDisable && busyId === pendingDisable.uid)}
        onConfirm={confirmToggleStatus}
        onCancel={() => setPendingDisable(null)}
      />
    </AdminLayout>
  );
}