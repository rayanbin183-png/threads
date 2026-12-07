import { z } from 'zod';

const signupPasswordSchema = z
  .string()
  .min(1, 'Password is required.')
  .min(8, 'Use at least 8 characters.')
  .max(128, 'Password must be 128 characters or fewer.')
  .refine((password) => password === password.trim(), {
    message: 'Remove spaces from the beginning or end.',
  })
  .regex(/^(?=.*[A-Za-z])(?=.*\d)/, 'Include at least one letter and one number.');
const signupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Full Name is required.')
      .min(2, 'Full Name must contain at least 2 characters.')
      .max(80, 'Full Name must be 80 characters or fewer.'),
    email: z
      .string()
      .trim()
      .min(1, 'Email Address is required.')
      .email('Enter a valid email address.'),
    password: signupPasswordSchema,
    confirmPassword: z.string().min(1, 'Confirm Password is required.'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });
const addressFieldSchemas = {
  label: z.string().trim().min(1, 'First Name is required.').max(40, 'Use 40 characters or fewer.'),
  recipient: z
    .string()
    .trim()
    .min(1, 'Second Name is required.')
    .max(80, 'Use 80 characters or fewer.'),
  phone: z
    .string()
    .trim()
    .refine((value) => {
      const digits = value.replace(/\D/g, '');
      return /^[+\d\s().-]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
    }, 'Use digits and standard phone symbols only; letters are not allowed (7–15 digits).'),
  line1: z
    .string()
    .trim()
    .min(5, 'Enter at least 5 characters.')
    .max(120, 'Use 120 characters or fewer.'),
  line2: z.string().trim().max(120, 'Use 120 characters or fewer.'),
  city: z.string().trim().min(2, 'Enter a valid city.').max(60, 'Use 60 characters or fewer.'),
  state: z
    .string()
    .trim()
    .min(2, 'Enter a valid state or region.')
    .max(60, 'Use 60 characters or fewer.'),
  postalCode: z
    .string()
    .trim()
    .min(3, 'Enter a valid postal code.')
    .max(12, 'Use 12 characters or fewer.')
    .regex(/^[A-Za-z0-9][A-Za-z0-9 -]*$/, 'Use letters, numbers, spaces, or hyphens.')
    .refine((value) => !/^([0-9])\1+$/.test(value.replace(/[ -]/g, '')), 'Repeated digits are not a valid postal code.'),
  country: z
    .string()
    .trim()
    .min(2, 'Enter a valid country.')
    .max(60, 'Use 60 characters or fewer.'),
};
const addressSchema = z.object(addressFieldSchemas).superRefine((address, context) => {
  if (/^(india|in)$/i.test(address.country.trim()) && !/^[1-9]\d{5}$/.test(address.postalCode))
    context.addIssue({ code: 'custom', path: ['postalCode'], message: 'Enter a valid 6-digit Indian PIN code.' });
  if (/^(india|in)$/i.test(address.country.trim())) {
    let digits = address.phone.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    if (!/^[6-9]\d{9}$/.test(digits))
      context.addIssue({ code: 'custom', path: ['phone'], message: 'Enter a valid Indian mobile number: 10 digits starting with 6–9. +91 is optional.' });
  }
});
const getSchemaError = (schema, value) => schema.safeParse(value).error?.issues[0]?.message || '';
const validateFullName = (value) => getSchemaError(signupSchema.shape.name, value);
const validateEmail = (value) => getSchemaError(signupSchema.shape.email, value);
const validateRegistrationPassword = (value) => getSchemaError(signupPasswordSchema, value);
const validatePasswordConfirmation = (password, confirmPassword) => {
  const result = signupSchema.safeParse({
    name: 'Threads Customer',
    email: 'customer@example.com',
    password,
    confirmPassword,
  });
  return result.error?.issues.find((issue) => issue.path[0] === 'confirmPassword')?.message || '';
};

export {
  signupSchema,
  addressSchema,
  addressFieldSchemas,
  validateFullName,
  validateEmail,
  validateRegistrationPassword,
  validatePasswordConfirmation,
};
