import { useState, useCallback } from "react";
import toast from "../features/toast/toast";

const useSubmitProtection = (asyncFn) => {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const execute = useCallback(
    async (...args) => {
      if (isSubmitting) {
        return;
      }

      setIsSubmitting(true);

      try {
        const result = await asyncFn(...args);

        setTimeout(() => {
          setIsSubmitting(false);
        }, 2000);

        return result;
      } catch (err) {
        toast.error(err.message || "Ошибка операции");
        setIsSubmitting(false);
        throw err;
      }
    },
    [asyncFn, isSubmitting],
  );

  return {
    isSubmitting,
    execute,
    resetError: () => {},
  };
};

export default useSubmitProtection;
