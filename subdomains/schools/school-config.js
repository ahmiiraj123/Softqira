// Public browser configuration. All school records are protected by Supabase RLS.
window.SCHOOLS_PILOT = {"url":"https://rjtqpzdybheyvbobelml.supabase.co","key":"sb_publishable_9IQgEFDB1rY3GqBoGcIXbw_3EBkhw1x"};

// Public routing for the production policy PDF pilot; the server separately
// requires an explicitly approved school, private storage and verified MFA.
if(window.location?.origin==='https://schools-workspace-live.pages.dev')
 window.SCHOOLS_POLICY_FILE_ORIGIN=window.location.origin;

// Exact dedicated Softqira hostname. Existing Pages configuration remains independently generated.
if(window.location?.origin==='https://schools.softqira.com'){
 window.SCHOOLS_PILOT.sessionOrigin=window.location.origin;
 // Invitation emails keep their existing verified callback.
 window.SCHOOLS_PILOT.firstOwnerInvitesReady=true;
 window.SCHOOLS_PILOT.onboardingInvitesReady=true;
 window.SCHOOLS_POLICY_FILE_ORIGIN=window.location.origin;
}
