export function translateAuthError(message?: string | null): string {
  if (!message) {
    return "Ocurrió un error de autenticación.";
  }

  const lower = message.toLowerCase();

  if (lower.includes("invalid login credentials")) {
    return "Correo o contraseña incorrectos.";
  }
  if (lower.includes("email not confirmed")) {
    return "Tu correo aún no ha sido confirmado. Revisa tu bandeja de entrada o reenvía el correo de confirmación.";
  }
  if (lower.includes("user already registered") || lower.includes("already been registered")) {
    return "Ya existe una cuenta registrada con este correo.";
  }
  if (lower.includes("password should be at least") || lower.includes("at least 6 characters")) {
    return "La contraseña debe tener al menos 6 caracteres.";
  }
  if (lower.includes("different from the old password") || lower.includes("same_password")) {
    return "La nueva contraseña debe ser diferente a la actual.";
  }
  if (lower.includes("rate limit") || lower.includes("only request this after") || lower.includes("over_email_send_rate_limit")) {
    return "Has realizado demasiados intentos. Espera unos segundos antes de solicitar otro correo.";
  }
  if (lower.includes("auth session missing") || lower.includes("expired") || lower.includes("invalid") || lower.includes("otp")) {
    return "El enlace ha expirado o no es válido. Solicita uno nuevo.";
  }

  return message;
}
