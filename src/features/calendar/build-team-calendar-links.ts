export interface TeamCalendarLinks {
  /** Flux .ics public de l'équipe. */
  httpsUrl: string;
  /** Même flux en `webcal://` : Apple Calendrier propose l'abonnement. */
  webcalUrl: string;
  googleUrl: string;
  outlookUrl: string;
}

interface TeamCalendarInput {
  /** Origine de l'API (EXPO_PUBLIC_API_URL) ; un `/` ou `/v1` final est toléré. */
  apiBaseUrl: string;
  clubSlug: string;
  teamId: string;
  /** Nom affiché dans l'agenda : « {club} — {équipe} ». */
  calendarName: string;
}

/** Liens d'abonnement à l'agenda d'une équipe (mêmes formules que le site). */
export function buildTeamCalendarLinks({ apiBaseUrl, clubSlug, teamId, calendarName }: TeamCalendarInput): TeamCalendarLinks {
  const base = apiBaseUrl.replace(/\/+$/, "").replace(/\/v1$/, "");
  const httpsUrl = `${base}/v1/public/clubs/${encodeURIComponent(clubSlug)}/teams/${encodeURIComponent(teamId)}/calendar.ics`;
  const webcalUrl = httpsUrl.replace(/^https?:\/\//, "webcal://");
  return {
    httpsUrl,
    webcalUrl,
    googleUrl: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl)}`,
    outlookUrl: `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(httpsUrl)}&name=${encodeURIComponent(calendarName)}`,
  };
}
