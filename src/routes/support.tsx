import { createFileRoute } from '@tanstack/react-router';
export const Route=createFileRoute('/support')({component:Support});
function Support(){return <main className="page-content"><h2>Help &amp; Support</h2><p className="page-lead">Contact the Ryzova team for project support.</p><a className="underline" href="mailto:support@ryzova.com">support@ryzova.com</a><p className="mt-4 text-sm">This workspace currently stores drafts locally. Live engineering and payments are not connected.</p></main>}
