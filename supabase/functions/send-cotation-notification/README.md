## Send Cotation Notification (SMTP)

Cette Edge Function envoie les notifications email pour les événements cotation:

- soumission
- rejet
- validation
- marquée gagnée

### Secrets requis

Configurer ces secrets côté Supabase:

- `SMTP_HOST`
- `SMTP_PORT` (ex: `587`)
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM` (ex: `support@shippinggreatlakes.com`)
- `SMTP_FROM_NAME` (ex: `SGL Cotation`)

### Déploiement

```bash
supabase functions deploy send-cotation-notification
```

### Exemple secrets (CLI)

```bash
supabase secrets set SMTP_HOST="smtp.votredomaine.com"
supabase secrets set SMTP_PORT="587"
supabase secrets set SMTP_USER="support@shippinggreatlakes.com"
supabase secrets set SMTP_PASS="***"
supabase secrets set SMTP_FROM="support@shippinggreatlakes.com"
supabase secrets set SMTP_FROM_NAME="SGL Cotation"
```

