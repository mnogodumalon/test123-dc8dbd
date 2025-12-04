import { useEffect, useState } from 'react';
import { format, startOfWeek, endOfWeek, parseISO, subDays, formatDistance } from 'date-fns';
import { de } from 'date-fns/locale';
import { LivingAppsService } from '@/services/livingAppsService';
import type { Workouts, Ernaehrung, Koerperdaten, Ziele, WorkoutLogs, Uebungen } from '@/types/app';

// UI Components
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';

// Icons
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Target,
  Dumbbell,
  Flame,
  AlertCircle,
  CheckCircle2,
  PlusCircle,
  Weight,
  Clock,
  Zap
} from 'lucide-react';

// Charts
import { AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

// Chart Colors
const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D', '#FFC658', '#FF6B9D'];

interface DashboardData {
  workouts: Workouts[];
  ernaehrung: Ernaehrung[];
  koerperdaten: Koerperdaten[];
  ziele: Ziele[];
  workoutLogs: WorkoutLogs[];
  uebungen: Uebungen[];
}

interface QuickWorkoutForm {
  datum: string;
  typ: string;
  dauer_minuten: number;
  stimmung: string;
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Quick Workout Form
  const [workoutForm, setWorkoutForm] = useState<QuickWorkoutForm>({
    datum: format(new Date(), 'yyyy-MM-dd'),
    typ: 'ganzkoerper',
    dauer_minuten: 60,
    stimmung: 'gut'
  });

  // Load all data
  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [workouts, ernaehrung, koerperdaten, ziele, workoutLogs, uebungen] = await Promise.all([
        LivingAppsService.getWorkouts(),
        LivingAppsService.getErnaehrung(),
        LivingAppsService.getKoerperdaten(),
        LivingAppsService.getZiele(),
        LivingAppsService.getWorkoutLogs(),
        LivingAppsService.getUebungen()
      ]);

      setData({ workouts, ernaehrung, koerperdaten, ziele, workoutLogs, uebungen });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Laden der Daten');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Quick Workout erstellen
  const handleQuickWorkout = async () => {
    setSubmitting(true);
    try {
      await LivingAppsService.createWorkout({
        datum: workoutForm.datum,
        typ: workoutForm.typ as any,
        dauer_minuten: workoutForm.dauer_minuten,
        stimmung: workoutForm.stimmung as any,
        rest_day: false
      });

      setDialogOpen(false);
      await loadData(); // Daten neu laden

      // Reset form
      setWorkoutForm({
        datum: format(new Date(), 'yyyy-MM-dd'),
        typ: 'ganzkoerper',
        dauer_minuten: 60,
        stimmung: 'gut'
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Erstellen des Workouts');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <Activity className="w-12 h-12 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Lade Dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto p-6">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Fehler</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button onClick={loadData} className="mt-4">Erneut versuchen</Button>
      </div>
    );
  }

  if (!data) return null;

  // --- DATEN BERECHNUNGEN ---

  const today = new Date();
  const weekStart = startOfWeek(today, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(today, { weekStartsOn: 1 });

  // Aktive Ziele
  const activeGoals = data.ziele.filter(z => z.fields.status === 'aktiv');
  const activeGoal = activeGoals[0]; // Nehmen wir das erste aktive Ziel

  // Workouts diese Woche
  const workoutsThisWeek = data.workouts.filter(w => {
    if (!w.fields.datum) return false;
    const workoutDate = parseISO(w.fields.datum);
    return workoutDate >= weekStart && workoutDate <= weekEnd && !w.fields.rest_day;
  });

  // Letztes Workout
  const lastWorkout = data.workouts
    .filter(w => w.fields.datum && !w.fields.rest_day)
    .sort((a, b) => {
      const dateA = a.fields.datum ? parseISO(a.fields.datum) : new Date(0);
      const dateB = b.fields.datum ? parseISO(b.fields.datum) : new Date(0);
      return dateB.getTime() - dateA.getTime();
    })[0];

  // Ernährung heute
  const todayStr = format(today, 'yyyy-MM-dd');
  const nutritionToday = data.ernaehrung.filter(e => e.fields.datum === todayStr);

  const todayCalories = nutritionToday.reduce((sum, e) => sum + (e.fields.kalorien || 0), 0);
  const todayProtein = nutritionToday.reduce((sum, e) => sum + (e.fields.protein || 0), 0);
  const todayCarbs = nutritionToday.reduce((sum, e) => sum + (e.fields.carbs || 0), 0);
  const todayFett = nutritionToday.reduce((sum, e) => sum + (e.fields.fett || 0), 0);

  // Körperdaten
  const latestBodyData = data.koerperdaten
    .filter(k => k.fields.datum)
    .sort((a, b) => {
      const dateA = a.fields.datum ? parseISO(a.fields.datum) : new Date(0);
      const dateB = b.fields.datum ? parseISO(b.fields.datum) : new Date(0);
      return dateB.getTime() - dateA.getTime();
    })[0];

  // Gewichtsverlauf (letzte 30 Tage)
  const weightData = data.koerperdaten
    .filter(k => k.fields.datum && k.fields.gewicht_kg)
    .filter(k => {
      const date = parseISO(k.fields.datum!);
      return date >= subDays(today, 30);
    })
    .sort((a, b) => {
      const dateA = parseISO(a.fields.datum!);
      const dateB = parseISO(b.fields.datum!);
      return dateA.getTime() - dateB.getTime();
    })
    .map(k => ({
      datum: format(parseISO(k.fields.datum!), 'dd.MM', { locale: de }),
      gewicht: k.fields.gewicht_kg
    }));

  // Gewichtstrend
  const weightTrend = weightData.length >= 2
    ? weightData[weightData.length - 1].gewicht! - weightData[0].gewicht!
    : 0;

  // Kalorien Verlauf (letzte 7 Tage)
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = subDays(today, 6 - i);
    const dateStr = format(date, 'yyyy-MM-dd');
    const dayNutrition = data.ernaehrung.filter(e => e.fields.datum === dateStr);
    const calories = dayNutrition.reduce((sum, e) => sum + (e.fields.kalorien || 0), 0);

    return {
      datum: format(date, 'EEE', { locale: de }),
      kalorien: calories,
      ziel: activeGoal?.fields.taeglich_kalorien || 2000
    };
  });

  // Makro-Verteilung heute
  const macroData = [
    { name: 'Protein', value: todayProtein, color: COLORS[0] },
    { name: 'Carbs', value: todayCarbs, color: COLORS[1] },
    { name: 'Fett', value: todayFett, color: COLORS[2] }
  ].filter(m => m.value > 0);

  // Workout-Typ Verteilung (letzte 30 Tage)
  const last30DaysWorkouts = data.workouts.filter(w => {
    if (!w.fields.datum) return false;
    const date = parseISO(w.fields.datum);
    return date >= subDays(today, 30) && !w.fields.rest_day;
  });

  const workoutTypeDistribution = last30DaysWorkouts.reduce((acc, w) => {
    const typ = w.fields.typ || 'sonstiges';
    acc[typ] = (acc[typ] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const workoutTypeData = Object.entries(workoutTypeDistribution).map(([typ, count], idx) => ({
    name: typ.charAt(0).toUpperCase() + typ.slice(1),
    value: count,
    color: COLORS[idx % COLORS.length]
  }));

  // Trainings-Streak berechnen
  const calculateStreak = () => {
    const sortedWorkouts = data.workouts
      .filter(w => w.fields.datum && !w.fields.rest_day)
      .sort((a, b) => {
        const dateA = parseISO(a.fields.datum!);
        const dateB = parseISO(b.fields.datum!);
        return dateB.getTime() - dateA.getTime();
      });

    if (sortedWorkouts.length === 0) return 0;

    let streak = 0;
    let checkDate = today;

    for (const workout of sortedWorkouts) {
      const workoutDate = parseISO(workout.fields.datum!);
      const daysDiff = Math.floor((checkDate.getTime() - workoutDate.getTime()) / (1000 * 60 * 60 * 24));

      if (daysDiff <= 2) { // Max 2 Tage Pause erlaubt
        streak++;
        checkDate = workoutDate;
      } else {
        break;
      }
    }

    return streak;
  };

  const trainingStreak = calculateStreak();

  // Wochenziel-Fortschritt
  const weeklyGoalProgress = activeGoal?.fields.trainingstage_pro_woche
    ? Math.round((workoutsThisWeek.length / activeGoal.fields.trainingstage_pro_woche) * 100)
    : 0;

  // --- RENDER ---

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-4xl font-bold">Fitness & Ernährungs-Tracker</h1>
          <p className="text-muted-foreground mt-1">
            {format(today, 'EEEE, d. MMMM yyyy', { locale: de })}
          </p>
        </div>

        {/* Quick Action Button */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="lg" className="gap-2">
              <PlusCircle className="w-5 h-5" />
              Workout hinzufügen
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Neues Workout erstellen</DialogTitle>
              <DialogDescription>
                Erstelle schnell ein neues Workout
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="datum">Datum</Label>
                <Input
                  id="datum"
                  type="date"
                  value={workoutForm.datum}
                  onChange={(e) => setWorkoutForm({ ...workoutForm, datum: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="typ">Trainingstyp</Label>
                <Select value={workoutForm.typ} onValueChange={(value) => setWorkoutForm({ ...workoutForm, typ: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="push">Push</SelectItem>
                    <SelectItem value="pull">Pull</SelectItem>
                    <SelectItem value="beine">Beine</SelectItem>
                    <SelectItem value="ganzkoerper">Ganzkörper</SelectItem>
                    <SelectItem value="oberkoerper">Oberkörper</SelectItem>
                    <SelectItem value="unterkoerper">Unterkörper</SelectItem>
                    <SelectItem value="cardio">Cardio</SelectItem>
                    <SelectItem value="sonstiges">Sonstiges</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="dauer">Dauer (Minuten)</Label>
                <Input
                  id="dauer"
                  type="number"
                  value={workoutForm.dauer_minuten}
                  onChange={(e) => setWorkoutForm({ ...workoutForm, dauer_minuten: parseInt(e.target.value) || 0 })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="stimmung">Stimmung</Label>
                <Select value={workoutForm.stimmung} onValueChange={(value) => setWorkoutForm({ ...workoutForm, stimmung: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="schlecht">Schlecht</SelectItem>
                    <SelectItem value="okay">Okay</SelectItem>
                    <SelectItem value="gut">Gut</SelectItem>
                    <SelectItem value="brutal">Brutal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Abbrechen</Button>
              <Button onClick={handleQuickWorkout} disabled={submitting}>
                {submitting ? 'Wird erstellt...' : 'Workout erstellen'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Ziel-Banner */}
      {activeGoal && (
        <Alert>
          <Target className="h-4 w-4" />
          <AlertTitle>Aktives Ziel</AlertTitle>
          <AlertDescription>
            {activeGoal.fields.trainingstage_pro_woche && (
              <>
                {workoutsThisWeek.length} / {activeGoal.fields.trainingstage_pro_woche} Trainingseinheiten diese Woche
                {weeklyGoalProgress >= 100 && <CheckCircle2 className="inline-block ml-2 w-4 h-4 text-green-600" />}
              </>
            )}
            {activeGoal.fields.taeglich_kalorien && (
              <> | Tagesziel: {activeGoal.fields.taeglich_kalorien} kcal</>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Workouts diese Woche */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Workouts diese Woche</CardTitle>
            <Dumbbell className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{workoutsThisWeek.length}</div>
            <p className="text-xs text-muted-foreground">
              {activeGoal?.fields.trainingstage_pro_woche && (
                <>Ziel: {activeGoal.fields.trainingstage_pro_woche} / Woche</>
              )}
            </p>
            {weeklyGoalProgress > 0 && (
              <div className="mt-2">
                <div className="h-2 bg-secondary rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${Math.min(weeklyGoalProgress, 100)}%` }}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Kalorien heute */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Kalorien heute</CardTitle>
            <Flame className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{todayCalories.toLocaleString('de-DE')}</div>
            <p className="text-xs text-muted-foreground">
              {activeGoal?.fields.taeglich_kalorien && (
                <>
                  Ziel: {activeGoal.fields.taeglich_kalorien.toLocaleString('de-DE')} kcal
                  {todayCalories > activeGoal.fields.taeglich_kalorien && (
                    <span className="text-orange-600 ml-1">Überschritten</span>
                  )}
                </>
              )}
            </p>
            {activeGoal?.fields.taeglich_kalorien && (
              <div className="mt-2">
                <div className="h-2 bg-secondary rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${todayCalories > activeGoal.fields.taeglich_kalorien ? 'bg-orange-500' : 'bg-primary'}`}
                    style={{ width: `${Math.min((todayCalories / activeGoal.fields.taeglich_kalorien) * 100, 100)}%` }}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Aktuelles Gewicht */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Aktuelles Gewicht</CardTitle>
            <Weight className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {latestBodyData?.fields.gewicht_kg ? `${latestBodyData.fields.gewicht_kg} kg` : 'N/A'}
            </div>
            {weightTrend !== 0 && (
              <div className={`flex items-center text-xs ${weightTrend > 0 ? 'text-orange-600' : 'text-green-600'}`}>
                {weightTrend > 0 ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
                {Math.abs(weightTrend).toFixed(1)} kg (30 Tage)
              </div>
            )}
          </CardContent>
        </Card>

        {/* Training Streak */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Training Streak</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{trainingStreak}</div>
            <p className="text-xs text-muted-foreground">
              {trainingStreak === 1 ? 'Tag' : 'Tage'} am Stück
            </p>
            {lastWorkout?.fields.datum && (
              <p className="text-xs text-muted-foreground mt-1">
                Letztes Workout: {formatDistance(parseISO(lastWorkout.fields.datum), today, { locale: de, addSuffix: true })}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <Tabs defaultValue="training" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="training">Training</TabsTrigger>
          <TabsTrigger value="ernaehrung">Ernährung</TabsTrigger>
          <TabsTrigger value="koerper">Körperdaten</TabsTrigger>
        </TabsList>

        {/* Training Tab */}
        <TabsContent value="training" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Workout-Typ Verteilung */}
            <Card>
              <CardHeader>
                <CardTitle>Trainingstyp-Verteilung</CardTitle>
                <CardDescription>Letzte 30 Tage</CardDescription>
              </CardHeader>
              <CardContent>
                {workoutTypeData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={workoutTypeData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={(entry) => entry.name}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {workoutTypeData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                    Keine Daten verfügbar
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Letzte Workouts */}
            <Card>
              <CardHeader>
                <CardTitle>Letzte Workouts</CardTitle>
                <CardDescription>Deine letzten Trainingseinheiten</CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px] pr-4">
                  {data.workouts
                    .filter(w => w.fields.datum && !w.fields.rest_day)
                    .sort((a, b) => {
                      const dateA = parseISO(a.fields.datum!);
                      const dateB = parseISO(b.fields.datum!);
                      return dateB.getTime() - dateA.getTime();
                    })
                    .slice(0, 10)
                    .map((workout) => (
                      <div key={workout.record_id} className="mb-4 pb-4 border-b last:border-0">
                        <div className="flex justify-between items-start">
                          <div>
                            <Badge variant="outline" className="mb-1">
                              {workout.fields.typ?.charAt(0).toUpperCase()}{workout.fields.typ?.slice(1)}
                            </Badge>
                            <p className="text-sm text-muted-foreground">
                              {workout.fields.datum && format(parseISO(workout.fields.datum), 'dd.MM.yyyy', { locale: de })}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {workout.fields.dauer_minuten} min
                            </p>
                            {workout.fields.stimmung && (
                              <Badge
                                variant={workout.fields.stimmung === 'brutal' ? 'default' : 'secondary'}
                                className="mt-1"
                              >
                                {workout.fields.stimmung.charAt(0).toUpperCase()}{workout.fields.stimmung.slice(1)}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Ernährung Tab */}
        <TabsContent value="ernaehrung" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Kalorien Verlauf */}
            <Card>
              <CardHeader>
                <CardTitle>Kalorien-Verlauf</CardTitle>
                <CardDescription>Letzte 7 Tage vs. Tagesziel</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={last7Days}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="datum" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="kalorien" fill={COLORS[0]} name="Kalorien" />
                    <Bar dataKey="ziel" fill={COLORS[3]} name="Ziel" opacity={0.3} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Makro-Verteilung heute */}
            <Card>
              <CardHeader>
                <CardTitle>Makro-Nährstoffe heute</CardTitle>
                <CardDescription>Protein, Kohlenhydrate, Fett</CardDescription>
              </CardHeader>
              <CardContent>
                {macroData.length > 0 ? (
                  <>
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie
                          data={macroData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={(entry) => `${entry.name}: ${entry.value}g`}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {macroData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="grid grid-cols-3 gap-4 mt-4">
                      <div className="text-center">
                        <p className="text-2xl font-bold">{todayProtein}g</p>
                        <p className="text-xs text-muted-foreground">Protein</p>
                        {activeGoal?.fields.taeglich_protein && (
                          <p className="text-xs text-muted-foreground">Ziel: {activeGoal.fields.taeglich_protein}g</p>
                        )}
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold">{todayCarbs}g</p>
                        <p className="text-xs text-muted-foreground">Carbs</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold">{todayFett}g</p>
                        <p className="text-xs text-muted-foreground">Fett</p>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                    Noch keine Mahlzeiten heute erfasst
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Heutige Mahlzeiten */}
          <Card>
            <CardHeader>
              <CardTitle>Heutige Mahlzeiten</CardTitle>
              <CardDescription>Was du heute gegessen hast</CardDescription>
            </CardHeader>
            <CardContent>
              {nutritionToday.length > 0 ? (
                <div className="space-y-4">
                  {nutritionToday.map((meal) => (
                    <div key={meal.record_id} className="flex justify-between items-start p-4 border rounded-lg">
                      <div className="flex-1">
                        <Badge variant="outline" className="mb-2">
                          {meal.fields.mahlzeit_typ?.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                        </Badge>
                        {meal.fields.beschreibung && (
                          <p className="text-sm text-muted-foreground">{meal.fields.beschreibung}</p>
                        )}
                      </div>
                      <div className="text-right space-y-1">
                        <p className="font-semibold">{meal.fields.kalorien} kcal</p>
                        <p className="text-xs text-muted-foreground">
                          P: {meal.fields.protein}g | C: {meal.fields.carbs}g | F: {meal.fields.fett}g
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  Noch keine Mahlzeiten heute erfasst
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Körperdaten Tab */}
        <TabsContent value="koerper" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Gewichtsverlauf */}
            <Card>
              <CardHeader>
                <CardTitle>Gewichtsverlauf</CardTitle>
                <CardDescription>Letzte 30 Tage</CardDescription>
              </CardHeader>
              <CardContent>
                {weightData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={weightData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="datum" />
                      <YAxis domain={['dataMin - 2', 'dataMax + 2']} />
                      <Tooltip />
                      <Area type="monotone" dataKey="gewicht" stroke={COLORS[0]} fill={COLORS[0]} fillOpacity={0.6} name="Gewicht (kg)" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                    Keine Gewichtsdaten verfügbar
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Aktuelle Körperdaten */}
            <Card>
              <CardHeader>
                <CardTitle>Aktuelle Körperdaten</CardTitle>
                <CardDescription>
                  {latestBodyData?.fields.datum && format(parseISO(latestBodyData.fields.datum), 'dd.MM.yyyy', { locale: de })}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {latestBodyData ? (
                  <div className="grid grid-cols-2 gap-4">
                    {latestBodyData.fields.gewicht_kg && (
                      <div>
                        <p className="text-2xl font-bold">{latestBodyData.fields.gewicht_kg} kg</p>
                        <p className="text-xs text-muted-foreground">Gewicht</p>
                      </div>
                    )}
                    {latestBodyData.fields.kfa_geschaetzt && (
                      <div>
                        <p className="text-2xl font-bold">{latestBodyData.fields.kfa_geschaetzt}%</p>
                        <p className="text-xs text-muted-foreground">Körperfett</p>
                      </div>
                    )}
                    {latestBodyData.fields.brustumfang && (
                      <div>
                        <p className="text-2xl font-bold">{latestBodyData.fields.brustumfang} cm</p>
                        <p className="text-xs text-muted-foreground">Brust</p>
                      </div>
                    )}
                    {latestBodyData.fields.taillenumfang && (
                      <div>
                        <p className="text-2xl font-bold">{latestBodyData.fields.taillenumfang} cm</p>
                        <p className="text-xs text-muted-foreground">Taille</p>
                      </div>
                    )}
                    {latestBodyData.fields.armumfang && (
                      <div>
                        <p className="text-2xl font-bold">{latestBodyData.fields.armumfang} cm</p>
                        <p className="text-xs text-muted-foreground">Arm</p>
                      </div>
                    )}
                    {latestBodyData.fields.beinumfang && (
                      <div>
                        <p className="text-2xl font-bold">{latestBodyData.fields.beinumfang} cm</p>
                        <p className="text-xs text-muted-foreground">Bein</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    Keine Körperdaten verfügbar
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Übungen Übersicht */}
      <Card>
        <CardHeader>
          <CardTitle>Übungsdatenbank</CardTitle>
          <CardDescription>{data.uebungen.length} Übungen verfügbar</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.uebungen.slice(0, 9).map((uebung) => (
              <div key={uebung.record_id} className="border rounded-lg p-3">
                <p className="font-medium">{uebung.fields.name}</p>
                <div className="flex gap-2 mt-2">
                  {uebung.fields.muskelgruppe && (
                    <Badge variant="secondary" className="text-xs">
                      {uebung.fields.muskelgruppe}
                    </Badge>
                  )}
                  {uebung.fields.equipment && (
                    <Badge variant="outline" className="text-xs">
                      {uebung.fields.equipment}
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
          {data.uebungen.length > 9 && (
            <p className="text-center text-sm text-muted-foreground mt-4">
              + {data.uebungen.length - 9} weitere Übungen
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
