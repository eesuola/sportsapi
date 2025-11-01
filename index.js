// API-Football AI Agent for Telex.im using Mastra Framework
// Proper implementation following HNG Stage 3 requirements

import { Mastra } from '@mastra/core';
import { createTool } from '@mastra/core';
import { z } from 'zod';

// Configuration
const API_FOOTBALL_KEY = process.env.API_FOOTBALL_KEY;
const API_FOOTBALL_BASE_URL = 'https://v3.football.api-sports.io';

// Cache for storing data
const dataCache = {
  standings: {},
  liveScores: null,
  lastUpdate: null
};

// Available leagues
const LEAGUES = {
  'premier-league': { id: 39, name: 'Premier League' },
  'la-liga': { id: 140, name: 'La Liga' },
  'bundesliga': { id: 78, name: 'Bundesliga' },
  'serie-a': { id: 135, name: 'Serie A' },
  'ligue-1': { id: 61, name: 'Ligue 1' }
};

// Helper function to make API requests
async function fetchFromAPIFootball(endpoint, params = '') {
  const url = `${API_FOOTBALL_BASE_URL}${endpoint}${params ? `?${params}` : ''}`;

  try {
    const response = await fetch(url, {
      headers: {
        'x-apisports-key': API_FOOTBALL_KEY
      }
    });
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('API-Football Error:', error.message);
    throw error;
  }
}

// Tool 1: Get League Standings
const getStandingsTool = createTool({
  id: 'get-standings',
  description: 'Fetches current league standings for a specified football league. Returns team rankings, points, wins, draws, losses, and goal difference.',
  inputSchema: z.object({
    league: z.enum(['premier-league', 'la-liga', 'bundesliga', 'serie-a', 'ligue-1'])
      .describe('The league identifier to get standings for')
  }),
  execute: async ({ context }) => {
    try {
      const { league } = context;
      const leagueData = LEAGUES[league];
      console.log(`📊 Fetching ${leagueData.name} standings...`);

      const currentYear = new Date().getFullYear();
      const data = await fetchFromAPIFootball('/standings', `league=${leagueData.id}&season=${currentYear}`);
      const standings = data.response?.[0]?.league?.standings?.[0] || [];

      // Cache the result
      dataCache.standings[league] = {
        data: standings,
        timestamp: new Date().toISOString()
      };

      if (standings.length === 0) {
        return `No standings data available for ${leagueData.name} right now. The season may not have started or data is being updated.`;
      }

      // Format standings for display
      let result = `📊 **${leagueData.name} Standings** (Top 10)\n\n`;

      standings.slice(0, 10).forEach((team, index) => {
        const position = team.rank;
        const name = team.team?.name || 'Unknown Team';
        const played = team.all?.played || 0;
        const wins = team.all?.win || 0;
        const draws = team.all?.draw || 0;
        const losses = team.all?.lose || 0;
        const points = team.points || 0;

        result += `${position}. ${name}\n`;
        result += `   P: ${played} | W: ${wins} | D: ${draws} | L: ${losses} | Pts: ${points}\n\n`;
      });

      result += `_Last updated: ${new Date().toLocaleTimeString()}_`;
      return result;

    } catch (error) {
      console.error('Error in getStandingsTool:', error);
      return `Sorry, I couldn't fetch the standings right now. Error: ${error.message}`;
    }
  }
});

// Tool 2: Get Live Scores
const getLiveScoresTool = createTool({
  id: 'get-live-scores',
  description: 'Fetches currently live football matches with real-time scores, match status, and team information.',
  inputSchema: z.object({}),
  execute: async () => {
    try {
      console.log('⚽ Fetching live scores...');
      const data = await fetchFromAPIFootball('/fixtures', 'live=all');
      const liveMatches = data.response || [];

      // Cache the result
      dataCache.liveScores = {
        data: liveMatches,
        timestamp: new Date().toISOString()
      };

      if (liveMatches.length === 0) {
        return `🔴 **No Live Matches**\n\nThere are no matches being played right now. Check back during match hours!\n\n_Tip: Most European matches are on weekends and weekday evenings (local time)._`;
      }

      // Format live scores
      let result = `🔴 **LIVE MATCHES** (${liveMatches.length})\n\n`;

      liveMatches.slice(0, 15).forEach((match, index) => {
        const homeTeam = match.teams?.home?.name || 'Home';
        const awayTeam = match.teams?.away?.name || 'Away';
        const homeScore = match.goals?.home ?? 0;
        const awayScore = match.goals?.away ?? 0;
        const status = match.fixture?.status?.short || 'LIVE';
        const elapsed = match.fixture?.status?.elapsed || '?';

        result += `${index + 1}. ${homeTeam} ${homeScore} - ${awayScore} ${awayTeam}\n`;
        result += `   Status: ${status} (${elapsed}')\n\n`;
      });

      result += `_Updated: ${new Date().toLocaleTimeString()}_`;
      return result;

    } catch (error) {
      console.error('Error in getLiveScoresTool:', error);
      return `Sorry, I couldn't fetch live scores right now. Error: ${error.message}`;
    }
  }
});

// Tool 3: Get Available Leagues
const getLeaguesTool = createTool({
  id: 'get-leagues',
  description: 'Lists all available football leagues that the agent can provide information about.',
  inputSchema: z.object({}),
  execute: async () => {
    let result = `⚽ **Available Football Leagues**\n\n`;

    Object.entries(LEAGUES).forEach(([key, value]) => {
      result += `• **${value.name}** - Use: \`${key}\`\n`;
    });

    result += `\n📖 **How to use:**\n`;
    result += `- "Show me premier-league standings"\n`;
    result += `- "What's the La Liga table?"\n`;
    result += `- "Bundesliga standings please"\n`;

    return result;
  }
});

// Initialize Mastra with agent configuration
const mastra = new Mastra({
  agents: [
    {
      name: 'apiFootballAgent',
      instructions: `You are a helpful and knowledgeable football (soccer) assistant powered by the API-Football API.

Your primary functions:
1. Provide current league standings for major European football leagues
2. Show live match scores with real-time updates
3. Help users understand league tables and match information

Available leagues:
- Premier League (England) - use: premier-league
- La Liga (Spain) - use: la-liga
- Bundesliga (Germany) - use: bundesliga
- Serie A (Italy) - use: serie-a
- Ligue 1 (France) - use: ligue-1

Guidelines for responses:
- Always be friendly and conversational
- Use emojis appropriately (⚽🔴📊🏆)
- Format data clearly with proper spacing
- When users ask about standings, use the get-standings tool with the correct league identifier
- When users ask about live matches or scores, use the get-live-scores tool
- When users ask what leagues you support, use the get-leagues tool
- If data isn't available, explain why and suggest when to check back
- Always include the last update time in your responses`,

      model: {
        provider: 'OPEN_AI',
        name: 'gpt-4o-mini',
        toolChoice: 'auto'
      },
      tools: {
        'get-standings': getStandingsTool,
        'get-live-scores': getLiveScoresTool,
        'get-leagues': getLeaguesTool
      }
    }
  ]
});

// Scheduled updates (Clock System)
async function scheduledUpdate() {
  console.log('⏰ Running scheduled update...');
  try {
    await getLiveScoresTool.execute({});
    await getStandingsTool.execute({ context: { league: 'premier-league' } });
    dataCache.lastUpdate = new Date().toISOString();
    console.log('✅ Scheduled update completed');
  } catch (error) {
    console.error('❌ Scheduled update failed:', error.message);
  }
}

// Start scheduled updates every 2 minutes
setInterval(scheduledUpdate, 2 * 60 * 1000);

// Run initial update
scheduledUpdate();

// Start Mastra server
mastra.serve({
  port: process.env.PORT || 3000
});

console.log('🚀 API-Football Agent with Mastra is running!');
console.log(`📡 Server: http://localhost:${process.env.PORT || 3000}`);
console.log(`🔗 A2A Endpoint: /api/agents/apiFootballAgent`);

export { mastra };
