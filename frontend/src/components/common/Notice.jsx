import { useEffect } from 'react';
import { useToast } from '../../context/ToastContext';

/**
 * Legacy Notice wrapper: automatically delegates to floating toast notification
 * so nothing pushes the layout down.
 */
export default function Notice({ message }) {
  const toast = useToast();

  useEffect(() => {
    if (message) {
      toast.success({ title: 'Notice', message });
    }
    // Intentionally depend on message only; toast API is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message]);

  return null;
}
