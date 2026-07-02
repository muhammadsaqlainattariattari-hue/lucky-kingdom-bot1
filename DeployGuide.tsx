import React from 'react';
import { ShieldCheck, Server, Key, FolderGit, Cpu, Terminal, Sparkles, Check } from 'lucide-react';

export default function DeployGuide() {
  const steps = [
    {
      title: 'Initialize with BotFather',
      icon: Key,
      desc: 'Create your Telegram bot from BotFather and get your unique BOT_TOKEN secret string.',
      list: [
        'Search for @BotFather on Telegram.',
        'Send /newbot, give it a name and choose a unique username ending in "bot".',
        'Copy the provided API access Token securely.'
      ]
    },
    {
      title: 'Configure the Environment',
      icon: Cpu,
      desc: 'Set up your secret environment variables locally to configure database credentials and bot paths.',
      list: [
        'Rename .env.example to .env inside your local folder.',
        'Paste your Telegram BOT_TOKEN.',
        'Set ADMIN_ID with your personal Telegram ID to gain instant Admin Panel control.',
        'Specify DATABASE_PATH=lucky_kingdom.db.'
      ]
    },
    {
      title: 'Install Dependencies',
      icon: Terminal,
      desc: 'Prepare your virtual environment (venv) and fetch the required async standard dependencies.',
      list: [
        'Run: python -m venv venv',
        'Run: source venv/bin/activate (On Windows: venv\\Scripts\\activate)',
        'Run: pip install -r requirements.txt'
      ]
    },
    {
      title: 'Launch and Run Polling',
      icon: Server,
      desc: 'Execute the master script. It will check, connect and automatically bootstrap database tables.',
      list: [
        'Run: python main.py',
        'Your console will notify table status and active polling hooks.',
        'Open Telegram and type /start to test the database registry!'
      ]
    }
  ];

  const deploymentTips = [
    {
      title: 'Railway (Recommended)',
      desc: 'Create a private service from your GitHub repo, input BOT_TOKEN and ADMIN_ID, and attach a persistent directory volume at /data/ to hold lucky_kingdom.db between software updates.'
    },
    {
      title: 'Render Workers',
      desc: 'Deploy as a Background Worker (no public port opened). Add custom Environment variables. Deploy with Python 3.9+ runtime configurations. Make sure to bind persistent storage if tracking daily streaks across updates.'
    }
  ];

  return (
    <div id="deployment-guide-viewport" className="space-y-8 max-w-5xl mx-auto py-2 select-text">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <span className="text-[11px] font-mono tracking-widest text-indigo-400 bg-indigo-950/40 border border-indigo-500/20 px-3 py-1 rounded-full uppercase">
          Setup Checklist
        </span>
        <h2 className="font-display font-bold text-2xl text-white">How to Run & Deploy Your Bot</h2>
        <p className="text-xs text-gray-400 leading-relaxed">
          Follow our clean step-by-step developer integration manual to run "Lucky Kingdom" locally on your machine or host it 24/7 on cloud providers.
        </p>
      </div>

      {/* Grid of Steps */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
        {steps.map((st, i) => {
          const Icon = st.icon;
          return (
            <div key={i} className="bg-gray-950/60 border border-gray-800 p-5 rounded-xl flex space-x-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5 text-indigo-400" />
              </div>
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <span className="font-mono text-[10px] text-indigo-400 bg-indigo-950 px-2 py-0.5 rounded-md border border-indigo-500/20">
                    Step {i + 1}
                  </span>
                  <h3 className="font-display font-semibold text-white text-sm">{st.title}</h3>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">{st.desc}</p>
                <ul className="space-y-1.5 pt-1 text-[11px] text-gray-300">
                  {st.list.map((item, idx) => (
                    <li key={idx} className="flex items-start">
                      <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0 mr-1.5 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      {/* Cloud Deploy */}
      <div className="bg-indigo-950/15 border border-indigo-500/15 rounded-xl p-5 space-y-4">
        <h3 className="font-display font-bold text-sm text-indigo-200 flex items-center space-x-2">
          <Sparkles className="w-4.5 h-4.5 text-indigo-400" />
          <span>Cloud Deployment Guidelines</span>
        </h3>
        <p className="text-xs text-indigo-200/70 leading-relaxed">
          Since a Telegram bot runs as a continuous long-polling listener, do not host it on a standard serverless HTTP function (like AWS Lambda or Vercel) which scales to zero. Instead, use a private worker container on Railway or Render.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          {deploymentTips.map((tip, idx) => (
            <div key={idx} className="bg-gray-950/40 p-4 rounded-lg border border-gray-800/60">
              <h4 className="font-display font-semibold text-xs text-white mb-1.5">{tip.title}</h4>
              <p className="text-[11px] text-gray-400 leading-relaxed">{tip.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
