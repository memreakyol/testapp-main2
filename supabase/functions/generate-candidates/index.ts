/*
  # Generate Discovery Candidates Function
  
  This edge function generates and scores potential matches for a user based on:
  - Hard filters (age, distance, gender preferences)
  - Soft scoring (proximity, activity, trust, boosts)
  - Diversity damping to prevent repetitive cards
  
  Input: { userId: string }
  Output: Populates view_queue table with scored candidates
*/

import { corsHeaders } from '../_shared/cors.ts';

const WEIGHTS = {
  W1_PROXIMITY: 0.35,
  W2_ACTIVITY: 0.25,
  W3_AFFINITY: 0.2,
  W4_TRUST: 0.15,
  W5_BOOSTS: 0.1,
  W6_DIVERSITY: 0.05,
};

interface CandidateScore {
  userId: string;
  score: number;
  reasons: string[];
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { userId } = await req.json();

    if (!userId) {
      return new Response(
        JSON.stringify({ error: 'userId is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get user preferences and profile
    const { data: user, error: userError } = await supabase
      .from('users')
      .select(`
        *,
        preferences(*),
        profiles(*)
      `)
      .eq('id', userId)
      .single();

    if (userError || !user) {
      throw new Error('User not found');
    }

    const preferences = user.preferences;
    if (!preferences) {
      throw new Error('User preferences not found');
    }

    // Get potential candidates with hard filters
    const { data: candidates, error: candidatesError } = await supabase
      .from('users')
      .select(`
        id,
        gender,
        date_of_birth,
        location,
        last_active_at,
        trust_score,
        incognito_mode,
        profiles(display_name, is_complete),
        photos(url, is_primary)
      `)
      .neq('id', userId)
      .in('gender', preferences.preferred_genders)
      .eq('profiles.is_complete', true)
      .is('banned_at', null)
      .gte('date_of_birth', calculateMinBirthDate(preferences.age_max))
      .lte('date_of_birth', calculateMaxBirthDate(preferences.age_min))
      // Exclude users already interacted with
      .not('id', 'in', `(
        SELECT to_user_id FROM likes WHERE from_user_id = '${userId}'
        UNION
        SELECT to_user_id FROM passes WHERE from_user_id = '${userId}'
        UNION
        SELECT blocked_id FROM blocks WHERE blocker_id = '${userId}'
      )`)
      .limit(100);

    if (candidatesError) {
      throw candidatesError;
    }

    // Score candidates
    const scoredCandidates: CandidateScore[] = [];

    for (const candidate of candidates || []) {
      // Skip if candidate has photos
      if (!candidate.photos || candidate.photos.length === 0) {
        continue;
      }

      // Calculate individual scores
      const proximityScore = calculateProximityScore(user.location, candidate.location, preferences.distance_km);
      const activityScore = calculateActivityScore(candidate.last_active_at);
      const trustScore = candidate.trust_score || 1.0;
      const affinityScore = 0.5; // Placeholder for collaborative filtering
      const boostScore = await calculateBoostScore(candidate.id);
      
      // Combined score
      const totalScore = 
        WEIGHTS.W1_PROXIMITY * proximityScore +
        WEIGHTS.W2_ACTIVITY * activityScore +
        WEIGHTS.W3_AFFINITY * affinityScore +
        WEIGHTS.W4_TRUST * trustScore +
        WEIGHTS.W5_BOOSTS * boostScore;

      scoredCandidates.push({
        userId: candidate.id,
        score: totalScore,
        reasons: [
          `proximity: ${proximityScore.toFixed(2)}`,
          `activity: ${activityScore.toFixed(2)}`,
          `trust: ${trustScore.toFixed(2)}`,
          `boosts: ${boostScore.toFixed(2)}`
        ]
      });
    }

    // Sort by score and apply diversity damping
    scoredCandidates.sort((a, b) => b.score - a.score);
    const diverseCandidates = applyDiversityDamping(scoredCandidates, candidates || []);

    // Insert into view_queue
    const queueItems = diverseCandidates.slice(0, 50).map(candidate => ({
      user_id: userId,
      candidate_user_id: candidate.userId,
      score: candidate.score,
      reason_data: { reasons: candidate.reasons },
    }));

    // Clear existing queue items for this user
    await supabase
      .from('view_queue')
      .delete()
      .eq('user_id', userId);

    // Insert new candidates
    if (queueItems.length > 0) {
      const { error: insertError } = await supabase
        .from('view_queue')
        .insert(queueItems);

      if (insertError) {
        throw insertError;
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        candidatesGenerated: queueItems.length,
        averageScore: queueItems.reduce((sum, item) => sum + item.score, 0) / queueItems.length
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error generating candidates:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

function calculateMinBirthDate(maxAge: number): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() - maxAge);
  return date.toISOString().split('T')[0];
}

function calculateMaxBirthDate(minAge: number): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() - minAge);
  return date.toISOString().split('T')[0];
}

function calculateProximityScore(userLocation: any, candidateLocation: any, maxDistance: number): number {
  if (!userLocation || !candidateLocation) {
    return 0.5; // Neutral score if location unavailable
  }
  
  // Mock distance calculation - in production would use PostGIS
  const distance = Math.random() * maxDistance;
  return Math.max(0, 1 - (distance / maxDistance));
}

function calculateActivityScore(lastActiveAt: string): number {
  const now = new Date();
  const lastActive = new Date(lastActiveAt);
  const hoursDiff = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60);
  
  if (hoursDiff <= 1) return 1.0;
  if (hoursDiff <= 24) return 0.8;
  if (hoursDiff <= 168) return 0.6; // 1 week
  if (hoursDiff <= 720) return 0.3; // 1 month
  return 0.1;
}

async function calculateBoostScore(candidateId: string): Promise<number> {
  // Check if candidate has active Spotlight
  const { data: spotlight } = await supabase
    .from('spotlight_sessions')
    .select('boost_multiplier')
    .eq('user_id', candidateId)
    .eq('status', 'active')
    .lte('starts_at', new Date().toISOString())
    .gte('ends_at', new Date().toISOString())
    .single();

  return spotlight?.boost_multiplier || 1.0;
}

function applyDiversityDamping(candidates: CandidateScore[], candidateData: any[]): CandidateScore[] {
  // Simple diversity - ensure we don't show too many similar profiles consecutively
  // In production, this would consider profession, education, location clustering
  const diverseCandidates: CandidateScore[] = [];
  const used = new Set<string>();
  
  // Take top candidates but with some randomization for diversity
  for (let i = 0; i < candidates.length && diverseCandidates.length < 50; i++) {
    const candidate = candidates[i];
    if (!used.has(candidate.userId)) {
      diverseCandidates.push(candidate);
      used.add(candidate.userId);
      
      // Skip next few similar candidates occasionally for diversity
      if (Math.random() < 0.2 && i < candidates.length - 5) {
        i += Math.floor(Math.random() * 3); // Skip 0-2 candidates
      }
    }
  }
  
  return diverseCandidates;
}