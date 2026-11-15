import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import ArrowOutwardIcon from '@mui/icons-material/ArrowOutward';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Typography from '@mui/material/Typography';
import { surfaceBorderRadius } from '../../theme/surfaceRadius';

export default function StatCard({ label, value, to }) {
  return (
    <Card
      variant="outlined"
      sx={(theme) => ({
        borderRadius: surfaceBorderRadius,
        transition: 'border-color 150ms, box-shadow 150ms',
        '&:hover': {
          borderColor: 'primary.main',
          boxShadow: theme.shadows[2],
        },
      })}
    >
      <CardActionArea component={RouterLink} to={to} sx={{ p: 2.5, height: '100%' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
          <Typography variant="body2" color="text.secondary">
            {label}
          </Typography>
          <ArrowOutwardIcon fontSize="small" sx={{ color: 'text.secondary' }} />
        </Box>
        <Typography variant="h4" fontWeight={700} color="text.primary">
          {value}
        </Typography>
      </CardActionArea>
    </Card>
  );
}