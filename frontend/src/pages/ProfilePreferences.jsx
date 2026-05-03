export default function ProfilePreferences() {
  return (
    <div className="px-4 flex flex-col gap-4 pt-2 pb-6" data-testid="profile-preferences-screen">
      <div className="bg-[#121212] rounded-2xl border border-white/10 p-4">
        <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/40 mb-3">App Preferences</p>
        <div className="space-y-0 text-sm">
          <div className="flex justify-between items-center py-3 border-b border-white/5">
            <div>
              <p className="text-white font-semibold">Units</p>
              <p className="text-xs text-white/50">Metric (kg, cm)</p>
            </div>
            <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-1 rounded-full bg-green-500/15 text-green-400">Active</span>
          </div>
          <div className="flex justify-between items-center py-3 border-b border-white/5">
            <div>
              <p className="text-white font-semibold">Theme</p>
              <p className="text-xs text-white/50">Dark — optimized for gyms</p>
            </div>
            <span className="text-[10px] font-bold tracking-wider uppercase text-white/40">Default</span>
          </div>
          <div className="flex justify-between items-center py-3">
            <div>
              <p className="text-white font-semibold">Offline mode</p>
              <p className="text-xs text-white/50">Always on — data is local-first</p>
            </div>
            <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-1 rounded-full bg-green-500/15 text-green-400">On</span>
          </div>
        </div>
      </div>
    </div>
  );
}
