-- Keep pending admin notifications actionable without copying applicant details into email.
UPDATE notification_email_outbox
SET payload = jsonb_set(
      payload,
      '{text}',
      to_jsonb('A fost primită o cerere nouă de aderare PCS. Pentru revizuire, deschide registrul de aderare din contul administrativ autorizat. Această notificare nu conține datele solicitantului.'::text),
      TRUE
    ),
    updated_at = NOW()
WHERE action = 'volunteer.signup_admin_email'
  AND status IN ('pending', 'retry', 'delivery_unknown');
