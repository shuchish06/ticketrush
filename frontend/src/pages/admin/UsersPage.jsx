import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
import PowerSettingsNewIcon from '@mui/icons-material/PowerSettingsNew';

import AdminLayout from '../../components/admin/AdminLayout';
import AdminConfirmDialog from '../../components/admin/AdminConfirmDialog';
import DataTableCard from '../../components/admin/DataTableCard';
import TablePaginationBar from '../../components/admin/TablePaginationBar';
import ErrorMessage from '../../components/common/ErrorMessage';
import { PAGE_SIZE } from '../../components/common/Pagination';
import { adminService } from '../../services/adminService';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../context/ToastContext';
import { surfaceBorderRadius } from '../../theme/surfaceRadius';

const statCardSx = {
  borderRadius: surfaceBorderRadius,
  p: '20px 24px',
  backgroundColor: '#ffffff',
  border: '1px solid #E0ECE7',
  boxShadow: '0 2px 8px rgba(22, 59, 50, 0.04)',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
};

const filterPaperSx = {
  borderRadius: surfaceBorderRadius,
  p: '16px 20px',
  display: 'flex',
  flexWrap: 'wrap',
  gap: 2,
  alignItems: 'center',
  backgroundColor: '#ffffff',
  border: '1px solid #E0ECE7',
  boxShadow: '0 2px 8px rgba(22, 59, 50, 0.04)',
  mb: 2.5,
};

const inputFieldSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px',
    backgroundColor: '#ffffff',
  },
  '& input': {
    py: 1.05,
    fontSize: '0.9rem',
  },
};

// Ensures dropdown arrow stays strictly inside input boundary
const selectFieldSx = {
  '& .MuiSelect-select': {
    paddingRight: '38px !important',
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    py: 1.05,
    fontSize: '0.9rem',
  },
  '& .MuiSelect-icon': {
    right: '10px !important',
    position: 'absolute',
    pointerEvents: 'none',
  },
  '& .MuiOutlinedInput-root': {
    borderRadius: '8px',
    backgroundColor: '#ffffff',
  },
};

const tableHeadCellSx = {
  py: 1.5,
  px: 2.5,
  fontSize: '0.72rem',
  fontWeight: 700,
  letterSpacing: '0.05em',
  color: '#526661',
  textTransform: 'uppercase',
  borderBottom: '1px solid #E0ECE7',
  backgroundColor: '#FFFFFF',
};

const tableBodyCellSx = {
  py: 2,
  px: 2.5,
  borderBottom: '1px solid #F0F6F3',
  verticalAlign: 'middle',
};

const tableRowHoverSx = {
  '&:hover': {
    backgroundColor: '#F9FDFB',
  },
};

function userInitial(user) {
  const source = user.display_name || user.email || user.uid || '';
  const letter = String(source).trim().charAt(0);
  return letter ? letter.toUpperCase() : '?';
}

function UserStatusBadge({ isActive }) {
  if (isActive) {
    return (
      <Box
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.75,
          px: 1.5,
          py: 0.5,
          borderRadius: '16px',
          backgroundColor: '#ECFDF5',
          border: '1px solid #D1FAE5',
          color: '#065F46',
          fontSize: '0.8rem',
          fontWeight: 600,
        }}
      >
        <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#10B981' }} />
        Active
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: 1.5,
        py: 0.5,
        borderRadius: '16px',
        backgroundColor: '#FEF2F2',
        border: '1px solid #FEE2E2',
        color: '#991B1B',
        fontSize: '0.8rem',
        fontWeight: 600,
      }}
    >
      <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#EF4444' }} />
      Disabled
    </Box>
  );
}

export default function UsersPage() {
  const { profile } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') || '';
  const role = searchParams.get('role') || '';
  const status = searchParams.get('status') || '';
  const page = Math.max(1, Number(searchParams.get('page') || '1'));

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rowError, setRowError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [pendingRole, setPendingRole] = useState(null);
  const [pendingDisable, setPendingDisable] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await adminService.listUsers({ q, role, status, page, limit: PAGE_SIZE }));
    } catch (err) {
      setData(null);
      setError(err.message || 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, [q, role, status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const search = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const params = new URLSearchParams(searchParams);

    const term = String(form.get('q') || '').trim();
    if (term) params.set('q', term);
    else params.delete('q');

    const roleVal = String(form.get('role') || '').trim();
    if (roleVal) params.set('role', roleVal);
    else params.delete('role');

    params.delete('page');
    setSearchParams(params);
  };

  const changeRole = async (user, targetRole) => {
    if (targetRole === user.role) return;
    const previousRole = user.role;
    setBusyId(user.uid);
    setRowError('');
    try {
      await adminService.setUserRole(user.uid, targetRole);
      toast.success({
        title: 'Role updated',
        message: `${user.email || user.uid} is now ${targetRole === 'admin' ? 'an admin' : 'a passenger'}.`,
        action: {
          label: 'Undo',
          onClick: () => changeRole(user, previousRole),
        },
      });
      await load();
    } catch (err) {
      setRowError(err.message || 'Could not change that role.');
      toast.error({
        title: 'Role update failed',
        message: err.message || 'Could not change that role.',
      });
    } finally {
      setBusyId('');
    }
  };

  const toggleStatus = async (user) => {
    setBusyId(user.uid);
    setRowError('');
    const willBeDisabled = user.is_active;
    try {
      await adminService.setUserStatus(user.uid, !user.is_active);
      toast.success({
        title: willBeDisabled ? 'Account disabled' : 'Account enabled',
        message: `${user.email || user.uid} is now ${willBeDisabled ? 'disabled' : 'active'}.`,
        action: {
          label: 'Undo',
          onClick: () => toggleStatus({ ...user, is_active: !user.is_active }),
        },
      });
      await load();
    } catch (err) {
      setRowError(err.message || 'Could not update that account.');
      toast.error({
        title: 'Status update failed',
        message: err.message || 'Could not update that account.',
      });
    } finally {
      setBusyId('');
    }
  };

  const confirmRoleChange = async () => {
    if (!pendingRole) return;
    const { user, targetRole } = pendingRole;
    setPendingRole(null);
    await changeRole(user, targetRole);
  };

  const confirmToggleStatus = async () => {
    if (!pendingDisable) return;
    const user = pendingDisable;
    setPendingDisable(null);
    await toggleStatus(user);
  };

  const items = data?.items || [];
  const statusCounts = data?.status_counts || {
    all: data?.total || 0,
    active: 0,
    admins: 0,
    disabled: 0,
  };

  const statusPills = [
    { key: '', label: 'All', count: statusCounts.all },
    { key: 'active', label: 'Active', count: statusCounts.active },
    { key: 'disabled', label: 'Disabled', count: statusCounts.disabled },
  ];

  return (
    <AdminLayout>
      {/* PAGE HEADER */}
      <Box sx={{ mb: 3 }}>
        <Typography
          variant="h4"
          component="h1"
          fontWeight={800}
          color="#111827"
          sx={{ mb: 0.5, letterSpacing: '-0.02em' }}
        >
          Users
        </Typography>
        <Typography variant="body2" color="#6B7280">
          Manage who can sign in and what they can do.
        </Typography>
      </Box>

      {/* TOP STAT CARDS (ROW OF 4) */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr 1fr', md: '1fr 1fr 1fr 1fr' },
          gap: 2.5,
          mb: 3,
        }}
      >
        {/* Card 1: Total users */}
        <Paper variant="outlined" sx={statCardSx}>
          <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
            {statusCounts.all}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Total users
          </Typography>
        </Paper>

        {/* Card 2: Active */}
        <Paper variant="outlined" sx={statCardSx}>
          <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
            {statusCounts.active}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Active
          </Typography>
        </Paper>

        {/* Card 3: Admins */}
        <Paper variant="outlined" sx={statCardSx}>
          <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
            {statusCounts.admins}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Admins
          </Typography>
        </Paper>

        {/* Card 4: Disabled */}
        <Paper variant="outlined" sx={statCardSx}>
          <Typography variant="h4" fontWeight={800} color="text.primary" sx={{ mb: 0.5, lineHeight: 1 }}>
            {statusCounts.disabled}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Disabled
          </Typography>
        </Paper>
      </Box>

      {/* FILTER BAR CARD */}
      <Paper
        component="form"
        key={`${q}-${role}`}
        onSubmit={search}
        variant="outlined"
        sx={filterPaperSx}
      >
        <TextField
          name="q"
          placeholder="Search by name or email"
          defaultValue={q}
          size="small"
          sx={{ flex: '1 1 280px', minWidth: 220, ...inputFieldSx }}
        />

        <TextField
          select
          name="role"
          defaultValue={role}
          size="small"
          sx={{ width: { xs: '100%', sm: 140 }, ...selectFieldSx }}
          SelectProps={{
            displayEmpty: true,
            renderValue: (val) => {
              if (!val) return 'All roles';
              return val === 'admin' ? 'Admin' : 'Passenger';
            },
          }}
        >
          <MenuItem value="">All roles</MenuItem>
          <MenuItem value="passenger">Passenger</MenuItem>
          <MenuItem value="admin">Admin</MenuItem>
        </TextField>

        <Button
          type="submit"
          variant="contained"
          size="medium"
          sx={{
            backgroundColor: '#2B7A68',
            '&:hover': { backgroundColor: '#216354' },
            borderRadius: '8px',
            textTransform: 'none',
            fontWeight: 600,
            px: 2.5,
            py: 0.95,
          }}
        >
          Search
        </Button>
      </Paper>

      {/* PILL STATUS TABS */}
      <Stack direction="row" spacing={1.5} sx={{ mb: 2.5 }}>
        {statusPills.map((pill) => {
          const active = (status || '') === pill.key;
          return (
            <Button
              key={pill.key}
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                if (pill.key) next.set('status', pill.key);
                else next.delete('status');
                next.delete('page');
                setSearchParams(next);
              }}
              sx={{
                borderRadius: '24px',
                textTransform: 'none',
                fontSize: '0.85rem',
                fontWeight: active ? 700 : 500,
                px: 2,
                py: 0.6,
                minWidth: 'auto',
                lineHeight: 1.2,
                backgroundColor: active ? '#163B32' : '#ffffff',
                color: active ? '#ffffff' : '#374151',
                border: active ? '1px solid #163B32' : '1px solid #E0ECE7',
                '&:hover': {
                  backgroundColor: active ? '#122E27' : '#F4F9F6',
                  borderColor: active ? '#122E27' : '#C7DDD4',
                },
              }}
            >
              {pill.label} · {pill.count}
            </Button>
          );
        })}
      </Stack>

      {rowError && <ErrorMessage message={rowError} />}
      {error && <ErrorMessage message={error} onRetry={load} />}

      {loading && (
        <Skeleton variant="rounded" height={320} sx={{ borderRadius: surfaceBorderRadius }} />
      )}

      {!loading && !error && items.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 6, backgroundColor: '#ffffff', borderRadius: surfaceBorderRadius, border: '1px solid #E0ECE7' }}>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
            No users match these filters.
          </Typography>
          {(q || role || status) && (
            <Button variant="outlined" onClick={() => setSearchParams(new URLSearchParams())}>
              Clear all filters
            </Button>
          )}
        </Box>
      )}

      {!loading && items.length > 0 && (
        <>
          <DataTableCard aria-label="Users">
            <TableHead>
              <TableRow>
                {['User', 'Status', 'Role', ''].map((heading) => (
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
                    {/* User */}
                    <TableCell sx={tableBodyCellSx}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box
                          sx={{
                            width: 36,
                            height: 36,
                            borderRadius: '50%',
                            backgroundColor: '#FED7AA',
                            color: '#9A3412',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: '0.85rem',
                            flexShrink: 0,
                          }}
                        >
                          {userInitial(user)}
                        </Box>
                        <Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <Typography fontWeight={700} fontSize="0.9rem" color="#111827">
                              {user.display_name || user.email || user.uid}
                            </Typography>
                            {ownRow && (
                              <Box
                                component="span"
                                sx={{
                                  px: 0.8,
                                  py: 0.2,
                                  borderRadius: '4px',
                                  backgroundColor: '#E6F4EA',
                                  color: '#137333',
                                  fontSize: '0.72rem',
                                  fontWeight: 600,
                                  lineHeight: 1,
                                }}
                              >
                                You
                              </Box>
                            )}
                          </Box>
                          {user.email && (
                            <Typography variant="caption" color="#6B7280" display="block">
                              {user.email}
                            </Typography>
                          )}
                        </Box>
                      </Box>
                    </TableCell>

                    {/* Status */}
                    <TableCell sx={tableBodyCellSx}>
                      <UserStatusBadge isActive={user.is_active} />
                    </TableCell>

                    {/* Role */}
                    <TableCell sx={tableBodyCellSx}>
                      <TextField
                        select
                        size="small"
                        aria-label={`Role for ${user.email || user.uid}`}
                        value={user.role}
                        disabled={ownRow || rowBusy}
                        onChange={(event) => {
                          const targetRole = event.target.value;
                          if (targetRole === user.role) return;
                          setPendingRole({ user, targetRole });
                        }}
                        sx={{
                          width: 140,
                          ...selectFieldSx,
                          '& .MuiOutlinedInput-root': {
                            borderRadius: '8px',
                            backgroundColor: ownRow ? '#F9FAFB' : '#ffffff',
                          },
                        }}
                      >
                        <MenuItem value="passenger">Passenger</MenuItem>
                        <MenuItem value="admin">Admin</MenuItem>
                      </TextField>
                      {ownRow && (
                        <Typography
                          variant="caption"
                          color="#6B7280"
                          display="block"
                          sx={{ mt: 0.75, maxWidth: 220, lineHeight: 1.3 }}
                        >
                          You can't change your own role or disable your account.
                        </Typography>
                      )}
                    </TableCell>

                    {/* Actions */}
                    <TableCell sx={{ ...tableBodyCellSx, textAlign: 'right' }}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<PowerSettingsNewIcon fontSize="small" />}
                        disabled={ownRow || rowBusy}
                        onClick={() => setPendingDisable(user)}
                        sx={{
                          borderRadius: '8px',
                          textTransform: 'none',
                          fontWeight: 600,
                          px: 2,
                          py: 0.6,
                          ...(ownRow
                            ? {
                                borderColor: '#E5E7EB',
                                color: '#9CA3AF !important',
                              }
                            : user.is_active
                            ? {
                                borderColor: '#FECACA',
                                color: '#DC2626',
                                backgroundColor: '#ffffff',
                                '&:hover': {
                                  borderColor: '#F87171',
                                  backgroundColor: '#FEF2F2',
                                },
                              }
                            : {
                                borderColor: '#A7F3D0',
                                color: '#059669',
                                backgroundColor: '#ffffff',
                                '&:hover': {
                                  borderColor: '#6EE7B7',
                                  backgroundColor: '#ECFDF5',
                                },
                              }),
                        }}
                      >
                        {user.is_active ? 'Disable' : 'Enable'}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </DataTableCard>

          <TablePaginationBar
            page={data?.page || page}
            total={data?.total || 0}
            limit={data?.limit || PAGE_SIZE}
            itemLabel="users"
            onPageChange={(nextPage) => {
              const params = new URLSearchParams(searchParams);
              if (nextPage > 1) params.set('page', String(nextPage));
              else params.delete('page');
              setSearchParams(params);
            }}
          />
        </>
      )}

      {/* ROLE CHANGE CONFIRMATION */}
      <AdminConfirmDialog
        open={Boolean(pendingRole)}
        title="Change this user's role?"
        message={
          pendingRole
            ? `${pendingRole.user.email || pendingRole.user.uid} will become ${
                pendingRole.targetRole === 'admin' ? 'an admin' : 'a passenger'
              }.`
            : ''
        }
        confirmLabel="Change role"
        cancelLabel="Keep role"
        busy={Boolean(pendingRole && busyId === pendingRole.user.uid)}
        onConfirm={confirmRoleChange}
        onCancel={() => setPendingRole(null)}
      />

      {/* DISABLE/ENABLE ACCOUNT CONFIRMATION */}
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
