"use client"

import { useEffect, useState } from "react"
import { Plus, Eye, EyeOff, Trash2, Key, AlertCircle } from "lucide-react"
import {
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"

import { Card } from "@/components/ui/card"

interface ApiKey {
  id: string
  name: string
  key: string
  credits: number
  status: "active" | "invalid" | "low-credits"
  createdAt: string
  lastUsed: string | null
  usageCycle?: { startAt: string | null; endAt: string | null } | null
  totalUsageUsd?: number | null
}

interface UsageHistoryEntry {
  id: string
  token: string
  fetchedAt: string
  cycleStart: string | null
  cycleEnd: string | null
  totalUsd: number | null
}

export default function DashboardPage() {
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [showNewKeyForm, setShowNewKeyForm] = useState(false)
  const [newKeyName, setNewKeyName] = useState("")
  const [newKeyValue, setNewKeyValue] = useState("")
  const [visibleKeys, setVisibleKeys] = useState<Set<string>>(new Set())
  const [usageToken, setUsageToken] = useState("")
  const [isCheckingUsage, setIsCheckingUsage] = useState(false)
  type UsageSummary = {
    usageCycle?: { startAt: string | null; endAt: string | null }
    totalUsageUsd?: number | null
    services?: Array<{ name: string; quantity: number; costUsd: number }>
    dailyTotals?: Array<{ date: string; totalUsd: number }>
    raw?: Record<string, unknown>
    error?: string
  }
  const [usageResult, setUsageResult] = useState<UsageSummary | null>(null)
  const [showRawUsage, setShowRawUsage] = useState(false)
  const [usageHistory, setUsageHistory] = useState<UsageHistoryEntry[]>([])

  const usageData = [
    { date: "Mon", usage: 4200 },
    { date: "Tue", usage: 3800 },
    { date: "Wed", usage: 4100 },
    { date: "Thu", usage: 3900 },
    { date: "Fri", usage: 4800 },
    { date: "Sat", usage: 2300 },
    { date: "Sun", usage: 2800 },
  ]

  const resourceData = [
    { name: "Compute", value: 45 },
    { name: "Storage", value: 30 },
    { name: "Transfer", value: 15 },
    { name: "Other", value: 10 },
  ]

  const colors = ["#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b"]

  const formatCurrency = (value?: number | null) => {
    if (typeof value !== "number") return "—"
    return value.toLocaleString(undefined, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 4,
    })
  }

  const recordUsageHistoryEntry = (token: string, summary: UsageSummary) => {
    if (summary.error) return
    const entry: UsageHistoryEntry = {
      id: Date.now().toString(),
      token,
      fetchedAt: new Date().toISOString(),
      cycleStart: summary.usageCycle?.startAt ?? null,
      cycleEnd: summary.usageCycle?.endAt ?? null,
      totalUsd: summary.totalUsageUsd ?? null,
    }
    setUsageHistory((prev) => [entry, ...prev].slice(0, 20))
  }

  const requestUsageSummary = async (token: string): Promise<UsageSummary> => {
    const response = await fetch(
      `https://api.apify.com/v2/users/me/usage/monthly?token=${encodeURIComponent(token)}`
    )

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`)
    }

    const payload = await response.json()
    const data = payload?.data ?? {}

    const services: Array<{ name: string; quantity: number; costUsd: number }> = []
    const monthlyUsage = data?.monthlyServiceUsage ?? {}
    for (const [name, details] of Object.entries(monthlyUsage)) {
      const quantity = typeof (details as any)?.quantity === "number" ? (details as any).quantity : undefined
      const cost =
        typeof (details as any)?.amountAfterVolumeDiscountUsd === "number"
          ? (details as any).amountAfterVolumeDiscountUsd
          : typeof (details as any)?.baseAmountUsd === "number"
            ? (details as any).baseAmountUsd
            : undefined

      if (typeof quantity === "number") {
        services.push({
          name,
          quantity,
          costUsd: typeof cost === "number" ? cost : 0,
        })
      }
    }

    const dailyTotals: Array<{ date: string; totalUsd: number }> = []
    if (Array.isArray(data?.dailyServiceUsages)) {
      data.dailyServiceUsages.forEach((entry: any) => {
        if (entry?.date) {
          dailyTotals.push({
            date: entry.date,
            totalUsd: typeof entry?.totalUsageCreditsUsd === "number" ? entry.totalUsageCreditsUsd : 0,
          })
        }
      })
    }

    return {
      usageCycle: data?.usageCycle
        ? {
            startAt: data.usageCycle.startAt ?? null,
            endAt: data.usageCycle.endAt ?? null,
          }
        : undefined,
      totalUsageUsd:
        typeof data?.totalUsageCreditsUsdAfterVolumeDiscount === "number"
          ? data.totalUsageCreditsUsdAfterVolumeDiscount
          : typeof data?.totalUsageCreditsUsdBeforeVolumeDiscount === "number"
            ? data.totalUsageCreditsUsdBeforeVolumeDiscount
            : undefined,
      services: services.sort((a, b) => b.costUsd - a.costUsd).slice(0, 5),
      dailyTotals,
      raw: data,
    }
  }

  useEffect(() => {
    const savedKeys = localStorage.getItem("apifyKeys")
    const savedUsage = localStorage.getItem("apifyUsageHistory")

    if (savedKeys) {
      setKeys(JSON.parse(savedKeys))
    } else {
      setKeys([
        {
          id: "1",
          name: "Production API Key",
          key: "apify_abc123def456ghi789jkl",
          credits: 1500,
          status: "active",
          createdAt: new Date("2024-11-01").toISOString(),
          lastUsed: new Date("2024-11-25").toISOString(),
          usageCycle: null,
          totalUsageUsd: null,
        },
        {
          id: "2",
          name: "Development Key",
          key: "apify_xyz789uvw456rst012qno",
          credits: 250,
          status: "low-credits",
          createdAt: new Date("2024-11-15").toISOString(),
          lastUsed: new Date("2024-11-24").toISOString(),
          usageCycle: null,
          totalUsageUsd: null,
        },
      ])
    }

    if (savedUsage) {
      try {
        setUsageHistory(JSON.parse(savedUsage))
      } catch {
        setUsageHistory([])
      }
    }
  }, [])

  useEffect(() => {
    localStorage.setItem("apifyKeys", JSON.stringify(keys))
  }, [keys])

  useEffect(() => {
    localStorage.setItem("apifyUsageHistory", JSON.stringify(usageHistory))
  }, [usageHistory])

  const handleAddKey = async () => {
    const trimmedName = newKeyName.trim()
    const trimmedValue = newKeyValue.trim()

    if (!trimmedName || !trimmedValue) return

    const keyId = Date.now().toString()
    const now = new Date().toISOString()

    const newKey: ApiKey = {
      id: keyId,
      name: trimmedName,
      key: trimmedValue,
      credits: 1000,
      status: "active",
      createdAt: now,
      lastUsed: null,
      usageCycle: null,
      totalUsageUsd: null,
    }

    setKeys((prev) => [...prev, newKey])
    setNewKeyName("")
    setNewKeyValue("")
    setShowNewKeyForm(false)

    try {
      const summary = await requestUsageSummary(trimmedValue)
      setKeys((prev) =>
        prev.map((key) =>
          key.id === keyId
            ? {
                ...key,
                usageCycle: summary.usageCycle ?? null,
                totalUsageUsd: summary.totalUsageUsd ?? null,
                lastUsed: new Date().toISOString(),
              }
            : key
        )
      )

      setUsageToken(trimmedValue)
      setUsageResult(summary)
      setShowRawUsage(false)
      recordUsageHistoryEntry(trimmedValue, summary)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error"
      setUsageResult({ error: `Unable to fetch usage: ${message}` })
    }
  }

  const handleDeleteKey = (id: string) => {
    setKeys((prev) => prev.filter((k) => k.id !== id))
  }

  const toggleKeyVisibility = (id: string) => {
    setVisibleKeys((prev) => {
      const clone = new Set(prev)
      if (clone.has(id)) {
        clone.delete(id)
      } else {
        clone.add(id)
      }
      return clone
    })
  }

  const maskKey = (key: string) => {
    if (key.length <= 8) return key
    return key.substring(0, 4) + "•".repeat(Math.max(0, key.length - 8)) + key.substring(key.length - 4)
  }

  const totalCredits = keys.reduce((sum, k) => sum + k.credits, 0)
  const activeKeys = keys.filter((k) => k.status === "active").length
  const lowCreditKeys = keys.filter((k) => k.status === "low-credits").length

  const fetchUsageForToken = async () => {
    const trimmedToken = usageToken.trim()

    if (!trimmedToken) {
      setUsageResult({ error: "Please enter a token first." })
      return
    }

    setIsCheckingUsage(true)
    setUsageResult(null)

    try {
      const summary = await requestUsageSummary(trimmedToken)
      setUsageResult(summary)
      setShowRawUsage(false)
      recordUsageHistoryEntry(trimmedToken, summary)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error"
      setUsageResult({ error: `Unable to fetch usage: ${message}` })
    } finally {
      setIsCheckingUsage(false)
    }
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="border-b border-border bg-background/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground">API Dashboard</h1>
              <p className="text-sm text-muted-foreground mt-1">Manage your API keys and monitor credits</p>
            </div>
            <button
              onClick={() => setShowNewKeyForm(!showNewKeyForm)}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition-opacity"
            >
              <Plus size={20} />
              New Key
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Credits</p>
                <p className="text-3xl font-bold text-foreground mt-2">{totalCredits.toLocaleString()}</p>
              </div>
              <Key className="text-primary" size={32} />
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Active Keys</p>
                <p className="text-3xl font-bold text-foreground mt-2">{activeKeys}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center">
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Low Credits</p>
                <p className="text-3xl font-bold text-foreground mt-2">{lowCreditKeys}</p>
              </div>
              <AlertCircle className="text-amber-500" size={32} />
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <Card className="col-span-1 lg:col-span-2 p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">Weekly Usage</h3>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={usageData}>
                <defs>
                  <linearGradient id="colorUsage" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
                <XAxis dataKey="date" stroke="#666" />
                <YAxis stroke="#666" />
                <Tooltip />
                <Area type="monotone" dataKey="usage" stroke="#3b82f6" fillOpacity={1} fill="url(#colorUsage)" />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <Card className="p-6">
            <h3 className="text-lg font-semibold text-foreground mb-4">Resource Breakdown</h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={resourceData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name} ${value}%`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {resourceData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        </div>

        {showNewKeyForm && (
          <Card className="p-6 mb-8 bg-card border-primary border-2">
            <h3 className="text-lg font-semibold text-foreground mb-4">Add New API Key</h3>
            <div className="flex flex-col sm:flex-row gap-4">
              <input
                type="text"
                placeholder="Key name (e.g., Production)"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                className="flex-1 px-3 py-2 bg-input border border-input rounded-lg text-foreground placeholder-muted-foreground"
              />
              <input
                type="text"
                placeholder="Paste your API key"
                value={newKeyValue}
                onChange={(e) => setNewKeyValue(e.target.value)}
                className="flex-1 px-3 py-2 bg-input border border-input rounded-lg text-foreground placeholder-muted-foreground"
              />
              <button
                onClick={handleAddKey}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition-opacity"
              >
                Add
              </button>
              <button
                onClick={() => setShowNewKeyForm(false)}
                className="px-4 py-2 bg-muted text-muted-foreground rounded-lg hover:opacity-80 transition-opacity"
              >
                Cancel
              </button>
            </div>
          </Card>
        )}

        <Card className="p-6 mb-8">
          <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
            <h3 className="text-lg font-semibold text-foreground">Check API Key Usage</h3>
            {usageResult?.raw && !usageResult?.error && (
              <button
                onClick={() => setShowRawUsage((prev) => !prev)}
                className="text-xs px-3 py-1 rounded-full border border-border text-muted-foreground hover:text-foreground transition"
              >
                {showRawUsage ? "Hide Raw JSON" : "Show Raw JSON"}
              </button>
            )}
          </div>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <input
                type="text"
                placeholder="Paste an Apify API token"
                value={usageToken}
                onChange={(e) => setUsageToken(e.target.value)}
                className="flex-1 px-3 py-2 bg-input border border-input rounded-lg text-foreground placeholder-muted-foreground"
              />
              <button
                onClick={fetchUsageForToken}
                disabled={isCheckingUsage}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {isCheckingUsage ? "Checking..." : "Fetch Usage"}
              </button>
            </div>
            {usageResult && (
              <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm space-y-4 text-foreground">
                {usageResult.error ? (
                  <p className="text-red-500">{usageResult.error}</p>
                ) : (
                  <div className="space-y-4">
                    <div className="grid gap-2 text-sm md:grid-cols-2">
                      <p>
                        <span className="font-medium">Cycle Start:</span>{" "}
                        {usageResult.usageCycle?.startAt
                          ? new Date(usageResult.usageCycle.startAt).toLocaleString()
                          : "Unknown"}
                      </p>
                      <p>
                        <span className="font-medium">Cycle End:</span>{" "}
                        {usageResult.usageCycle?.endAt
                          ? new Date(usageResult.usageCycle.endAt).toLocaleString()
                          : "Unknown"}
                      </p>
                      <p>
                        <span className="font-medium">Total Usage:</span>{" "}
                        {formatCurrency(usageResult.totalUsageUsd)}
                      </p>
                    </div>

                    {usageResult.services && usageResult.services.length > 0 && (
                      <div>
                        <p className="font-medium mb-2">Top Services</p>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs md:text-sm">
                            <thead>
                              <tr className="text-left text-muted-foreground">
                                <th className="py-2 pr-4">Service</th>
                                <th className="py-2 pr-4">Quantity</th>
                                <th className="py-2 pr-4">Cost</th>
                              </tr>
                            </thead>
                            <tbody>
                              {usageResult.services.map((service) => (
                                <tr key={service.name} className="border-t border-border/60">
                                  <td className="py-2 pr-4 font-medium">{service.name}</td>
                                  <td className="py-2 pr-4">{service.quantity.toLocaleString()}</td>
                                  <td className="py-2 pr-4">{formatCurrency(service.costUsd)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {usageResult.dailyTotals && usageResult.dailyTotals.length > 0 && (
                      <div>
                        <p className="font-medium mb-2">Daily Totals</p>
                        <div className="space-y-1 text-xs md:text-sm text-muted-foreground">
                          {usageResult.dailyTotals.slice(0, 7).map((day) => (
                            <div key={day.date} className="flex justify-between">
                              <span>{new Date(day.date).toLocaleDateString()}</span>
                              <span>{formatCurrency(day.totalUsd)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {showRawUsage && usageResult.raw && (
                      <div className="rounded-lg border border-border/80 bg-background/60">
                        <pre className="p-3 text-xs overflow-auto max-h-72">
                          {JSON.stringify(usageResult.raw, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>

        {usageHistory.length > 0 && (
          <Card className="p-6 mb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-foreground">Usage History</h3>
              <button
                onClick={() => setUsageHistory([])}
                className="text-xs text-red-500 hover:text-red-400"
              >
                Clear
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-border text-muted-foreground">
                    <th className="py-2 pr-4">Token</th>
                    <th className="py-2 pr-4">Cycle</th>
                    <th className="py-2 pr-4">Total Usage</th>
                    <th className="py-2 pr-4">Fetched</th>
                  </tr>
                </thead>
                <tbody>
                  {usageHistory.map((entry) => (
                    <tr key={entry.id} className="border-b border-border/60">
                      <td className="py-3 pr-4 font-mono text-xs">
                        {entry.token.length > 20
                          ? `${entry.token.slice(0, 6)}…${entry.token.slice(-4)}`
                          : entry.token}
                      </td>
                      <td className="py-3 pr-4">
                        {entry.cycleStart
                          ? `${new Date(entry.cycleStart).toLocaleDateString()} → ${
                              entry.cycleEnd ? new Date(entry.cycleEnd).toLocaleDateString() : "?"
                            }`
                          : "Unknown"}
                      </td>
                      <td className="py-3 pr-4">
                        {entry.totalUsd !== null ? formatCurrency(entry.totalUsd) : "—"}
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {new Date(entry.fetchedAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <Card className="p-6">
          <h3 className="text-lg font-semibold text-foreground mb-4">API Keys</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Name</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Key</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Credits</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Status</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Cycle</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Usage</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Last Used</th>
                  <th className="text-left py-3 px-4 font-semibold text-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {keys.map((key) => (
                  <tr key={key.id} className="border-b border-border hover:bg-muted/50 transition-colors">
                    <td className="py-4 px-4 text-foreground font-medium">{key.name}</td>
                    <td className="py-4 px-4 font-mono text-xs">
                      <div className="flex items-center gap-2">
                        <code className="text-muted-foreground">{visibleKeys.has(key.id) ? key.key : maskKey(key.key)}</code>
                        <button
                          onClick={() => toggleKeyVisibility(key.id)}
                          className="text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {visibleKeys.has(key.id) ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-foreground">{key.credits.toLocaleString()}</td>
                    <td className="py-4 px-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${
                          key.status === "active"
                            ? "bg-emerald-500/20 text-emerald-400"
                            : key.status === "low-credits"
                              ? "bg-amber-500/20 text-amber-400"
                              : "bg-red-500/20 text-red-400"
                        }`}
                      >
                        {key.status === "active" ? "Active" : key.status === "low-credits" ? "Low Credits" : "Invalid"}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-muted-foreground text-xs">
                      {key.usageCycle?.startAt ? (
                        <>
                          {new Date(key.usageCycle.startAt).toLocaleDateString()}{" "}
                          <span className="text-muted-foreground/70">→</span>{" "}
                          {key.usageCycle?.endAt
                            ? new Date(key.usageCycle.endAt).toLocaleDateString()
                            : "?"}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-4 px-4 text-foreground">
                      {formatCurrency(key.totalUsageUsd)}
                    </td>
                    <td className="py-4 px-4 text-muted-foreground text-xs">
                      {key.lastUsed ? new Date(key.lastUsed).toLocaleDateString() : "Never"}
                    </td>
                    <td className="py-4 px-4">
                      <button
                        onClick={() => handleDeleteKey(key.id)}
                        className="text-red-500 hover:text-red-400 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </main>
  )
}

