export function normalizeCountryCode(code) {
  const cleaned = String(code || '').replace(/\s+/g, '').trim();
  if (!cleaned) return '';
  return cleaned.startsWith('+') ? cleaned : `+${cleaned.replace(/^\++/, '')}`;
}

export function normalizePhone(phone) {
  return String(phone || '').replace(/[\s\-().]+/g, '').trim();
}

export function validateLeadForm(values) {
  const errors = {};
  const name = String(values.name || '').trim();
  const email = String(values.email || '').trim();
  const countryCode = normalizeCountryCode(values.country_code);
  const phone = normalizePhone(values.phone);
  const statusId = String(values.status_id || '').trim();
  const dealValue = values.deal_value;

  if (!name) {
    errors.name = 'Lead name is required.';
  } else if (name.length < 2 || name.length > 150) {
    errors.name = 'Lead name must be between 2 and 150 characters.';
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!countryCode) {
    errors.country_code = 'Country code is required.';
  } else if (!/^\+[1-9][0-9]{0,3}$/.test(countryCode)) {
    errors.country_code = 'Country code must be in format like +91 or +1.';
  }

  if (!phone) {
    errors.phone = 'Phone number is required.';
  } else if (!/^[0-9]{6,15}$/.test(phone)) {
    errors.phone = 'Phone number must contain 6 to 15 digits.';
  }

  if (!statusId) {
    errors.status_id = 'Select a lead status.';
  }

  if (dealValue !== '' && dealValue !== null && dealValue !== undefined) {
    const num = Number(dealValue);
    if (Number.isNaN(num) || num < 0) {
      errors.deal_value = 'Deal value must be zero or greater.';
    }
  }

  return errors;
}

export function validateUserForm(values, isEdit = false) {
  const errors = {};
  const name = String(values.name || '').trim();
  const email = String(values.email || '').trim();
  const password = String(values.password || '');
  const role = String(values.role || '').trim();

  if (!name) {
    errors.name = 'Name is required.';
  } else if (name.length < 2 || name.length > 100) {
    errors.name = 'Name must be between 2 and 100 characters.';
  }

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!isEdit && !password) {
    errors.password = 'Password is required.';
  } else if (password && password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  if (!['admin', 'user'].includes(role)) {
    errors.role = 'Select a valid role.';
  }

  return errors;
}

export function validateStatusForm(values) {
  const errors = {};
  const name = String(values.name || '').trim();

  if (!name) {
    errors.name = 'Status name is required.';
  } else if (name.length < 2 || name.length > 60) {
    errors.name = 'Status name must be between 2 and 60 characters.';
  }

  return errors;
}

export function validateFollowUpForm(values) {
  const errors = {};
  const statusId = String(values.status_id || '').trim();
  const message = String(values.message || '').trim();
  const nextDate = String(values.next_interaction_date || '').trim();

  if (!statusId) {
    errors.status_id = 'Select a status.';
  }

  if (!message) {
    errors.message = 'Enter a follow-up note.';
  } else if (message.length > 2000) {
    errors.message = 'Message cannot exceed 2000 characters.';
  }

  if (nextDate && !/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
    errors.next_interaction_date = 'Enter a valid YYYY-MM-DD date.';
  }

  return errors;
}

