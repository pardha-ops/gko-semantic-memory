import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';

dotenv.config();

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_ANON_KEY!
);

async function simulateResolution() {
  console.log('\n[GKO Demo] Step 1: Marking first run failures as RESOLVED');
  console.log('[GKO Demo] Simulating: engineer fixed the bugs\n');

  const { data: oldest } = await supabase
    .from('failure_embeddings')
    .select('run_id, test_name')
    .order('created_at', { ascending: true })
    .limit(10);

  if (!oldest || oldest.length === 0) {
    console.log('[GKO Demo] No failures found. Run npx playwright test first.');
    return;
  }

  const firstRunId = oldest[0].run_id;
  console.log(`[GKO Demo] Resolving failures from run: ${firstRunId}`);

  const { error } = await supabase
    .from('failure_embeddings')
    .update({
      status: 'resolved',
      resolved_at: new Date().toISOString()
    })
    .eq('run_id', firstRunId);

  if (error) {
    console.error('[GKO Demo] Update failed:', error);
    return;
  }

  const resolved = oldest.filter(f => f.run_id === firstRunId);
  console.log(`[GKO Demo] ${resolved.length} failures marked as resolved:`);
  resolved.forEach(f => console.log(`  - ${f.test_name}`));

  console.log('\n[GKO Demo] Step 2: Now run: npx playwright test');
  console.log('[GKO Demo] System will detect REGRESSION against resolved failures');
  console.log('[GKO Demo] Slack will fire: REGRESSION DETECTED - HIGH confidence\n');
}

simulateResolution().catch(console.error);