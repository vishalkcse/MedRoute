import React from 'react';

export function StatsCard({
  title,
  value,
  subtitle,
  subtitleType = 'neutral',
  icon,
  iconColor = 'bg-blue-600',
}) {
  const Icon = icon;
  const subColorClass = {
    positive: 'text-emerald-600 dark:text-emerald-400',
    negative: 'text-rose-600 dark:text-rose-400',
    warning: 'text-amber-600 dark:text-amber-400',
    neutral: 'text-gray-500 dark:text-gray-400',
  }[subtitleType];

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 hover:shadow-lg transition-all duration-300 group">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-gray-500 dark:text-gray-400 text-xs font-semibold mb-1.5 uppercase tracking-wider">
            {title}
          </p>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-1 truncate">
            {value}
          </h3>
          {subtitle && (
            <p className={`text-xs font-semibold ${subColorClass}`}>{subtitle}</p>
          )}
        </div>
        <div
          className={`${iconColor} p-3 rounded-xl shadow-md transition-transform group-hover:scale-105 shrink-0`}
        >
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </div>
  );
}
