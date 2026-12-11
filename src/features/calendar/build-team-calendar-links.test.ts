import { buildTeamCalendarLinks } from "./build-team-calendar-links";

const CLUB = "sc-sete-basket";
const TEAM = "26506c73-6595-448f-8441-489122bf3e44";
const REAL = `https://api.ball-manager.fr/v1/public/clubs/${CLUB}/teams/${TEAM}/calendar.ics`;
const build = (apiBaseUrl: string, over: Partial<Parameters<typeof buildTeamCalendarLinks>[0]> = {}) =>
  buildTeamCalendarLinks({ apiBaseUrl, clubSlug: CLUB, teamId: TEAM, calendarName: "SC Sète Basket — U15F", ...over });

describe("buildTeamCalendarLinks", () => {
  it("httpsUrl : base sans / final, avec / final, jamais de // ni de /v1/v1", () => {
    const bases = ["https://api.ball-manager.fr", "https://api.ball-manager.fr/", "https://api.ball-manager.fr/v1", "https://api.ball-manager.fr/v1/"];
    for (const base of bases) expect(build(base).httpsUrl).toBe(REAL);
  });

  it("webcalUrl : httpsUrl avec webcal://", () => {
    expect(build("https://api.ball-manager.fr").webcalUrl).toBe(REAL.replace("https://", "webcal://"));
  });

  it("googleUrl : URL webcal encodée", () => {
    expect(build("https://api.ball-manager.fr").googleUrl).toBe(`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(REAL.replace("https://", "webcal://"))}`);
    expect(build("https://api.ball-manager.fr").googleUrl).toBe(
      "https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fapi.ball-manager.fr%2Fv1%2Fpublic%2Fclubs%2Fsc-sete-basket%2Fteams%2F26506c73-6595-448f-8441-489122bf3e44%2Fcalendar.ics",
    );
  });

  it("outlookUrl : url= (https) et name= encodés, nom avec è, — et espaces", () => {
    const { outlookUrl } = build("https://api.ball-manager.fr", { calendarName: "Sète Basket — U15 Élite" });
    expect(outlookUrl).toBe(
      "https://outlook.live.com/calendar/0/addfromweb?url=https%3A%2F%2Fapi.ball-manager.fr%2Fv1%2Fpublic%2Fclubs%2Fsc-sete-basket%2Fteams%2F26506c73-6595-448f-8441-489122bf3e44%2Fcalendar.ics&name=S%C3%A8te%20Basket%20%E2%80%94%20U15%20%C3%89lite",
    );
  });

  it("clubSlug et teamId sont encodés dans le chemin", () => {
    const { httpsUrl } = build("https://api.ball-manager.fr", { clubSlug: "a b/c", teamId: "x?y#z" });
    expect(httpsUrl).toBe("https://api.ball-manager.fr/v1/public/clubs/a%20b%2Fc/teams/x%3Fy%23z/calendar.ics");
  });

  it("exemple réel : base de production", () => {
    expect(build("https://api.ball-manager.fr").httpsUrl).toBe("https://api.ball-manager.fr/v1/public/clubs/sc-sete-basket/teams/26506c73-6595-448f-8441-489122bf3e44/calendar.ics");
  });
});
