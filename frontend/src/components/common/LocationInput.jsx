import React, { useEffect, useState } from 'react';
import Autocomplete, { createFilterOptions } from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { locationService } from '../../services/locationService';

const filterLocations = createFilterOptions({
  stringify: (option) => `${option.name} ${option.code ?? ''} ${option.kind ?? ''}`,
});

export default function LocationInput({ id, label, value, onChange, placeholder, kind = '' }) {
  const [options, setOptions] = useState([]);

  useEffect(() => {
    let active = true;
    const handle = setTimeout(async () => {
      try {
        const rows = await locationService.search(value, kind);
        if (active) setOptions(Array.isArray(rows) ? rows : []);
      } catch {
        if (active) setOptions([]);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(handle);
    };
  }, [value, kind]);

  return (
    <Box>
      <Typography
        component="label"
        htmlFor={id}
        variant="subtitle2"
        sx={{ display: 'block', mb: 0.5, color: 'text.secondary', textAlign: 'left' }}
      >
        {label}
      </Typography>
      <Autocomplete
        fullWidth
        freeSolo
        id={id}
        openOnFocus
        forcePopupIcon={false}
        options={options}
        inputValue={value}
        filterOptions={filterLocations}
        getOptionLabel={(option) => (typeof option === 'string' ? option : option.name)}
        onInputChange={(_, next, reason) => {
          if (reason === 'input' || reason === 'clear') onChange(next);
        }}
        onChange={(_, next) => {
          if (typeof next === 'string') onChange(next);
          else if (next) onChange(next.name);
          else onChange('');
        }}
        slotProps={{
          popper: {
            placement: 'top-start',
            style: { width: 'max-content' },
          },
          paper: {
            sx: { width: 'max-content', minWidth: 320, maxWidth: 480 },
          },
          listbox: { style: { maxHeight: 240 } },
        }}
        renderOption={(props, option) => {
          const { key, ...rest } = props;
          return (
            <li key={key} {...rest}>
              {option.name}
              {option.code ? ` (${option.code})` : ''} · {option.kind}
            </li>
          );
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            placeholder={placeholder}
            variant="outlined"
            size="medium"
            fullWidth
            hiddenLabel
          />
        )}
      />
    </Box>
  );
}
