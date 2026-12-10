// Password rule chosen by the site owner on 2026-12-06: at least 6 characters,
// with at least one letter and one digit. Symbols are allowed but not required.
export const minPasswordLength = 6;

export const strongPasswordPattern = /^(?=.*[A-Za-z])(?=.*\d).{6,}$/;

export const strongPasswordMessage =
  "Parola trebuie sa aiba minim 6 caractere si sa contina cel putin o litera si o cifra.";
