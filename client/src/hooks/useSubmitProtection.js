import { useState, useCallback } from "react";

const useSubmitProtection = (asyncFn) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const execute = useCallback(
    async (...args) => {
      if (isSubmitting) {
        console.log("⏳ Предотвращен повторный вызов");
        return;
      }

      setIsSubmitting(true);
      setError(null);

      try {
        const result = await asyncFn(...args);

        setTimeout(() => {
          setIsSubmitting(false);
        }, 2000);

        return result;
      } catch (err) {
        setError(err.message);
        setIsSubmitting(false);
        throw err;
      }
    },
    [asyncFn, isSubmitting],
  );

  return {
    isSubmitting,
    error,
    execute,
    resetError: () => setError(null),
  };
};

export default useSubmitProtection;
