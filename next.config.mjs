// Only expose readiness. Never bundle the service role key itself.
export default {
  env: {
    ASALVEST_SERVER_READY: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
      ? "yes"
      : "no",
  },
};
