export interface AmbientWeather {
  temperatureC: number;
  condition: string;
}

const WEATHER_CODE_LABELS: Record<number, string> = {
  0: 'Clear Sky',
  1: 'Mainly Clear',
  2: 'Partly Cloudy',
  3: 'Overcast',
  45: 'Foggy',
  48: 'Mist',
  51: 'Light Drizzle',
  53: 'Drizzle',
  61: 'Light Rain',
  63: 'Rain',
  65: 'Heavy Rain',
  71: 'Light Snow',
  80: 'Showers',
  95: 'Thunderstorm',
};

let cachedWeather: AmbientWeather | null = null;

export async function fetchAmbientWeather(): Promise<AmbientWeather> {
  if (cachedWeather) return cachedWeather;

  const coords = await new Promise<{ lat: number; lon: number }>((resolve) => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
        () => resolve({ lat: 28.6139, lon: 77.209 }),
        { timeout: 2500 }
      );
    } else {
      resolve({ lat: 28.6139, lon: 77.209 });
    }
  });

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat.toFixed(4)}&longitude=${coords.lon.toFixed(4)}&current=temperature_2m,weather_code&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather error ${res.status}`);
  const data = (await res.json()) as {
    current?: { temperature_2m?: number; weather_code?: number };
  };

  const temp = Math.round(data.current?.temperature_2m ?? 24);
  const code = data.current?.weather_code ?? 0;
  const weather: AmbientWeather = {
    temperatureC: temp,
    condition: WEATHER_CODE_LABELS[code] ?? 'Clear',
  };
  cachedWeather = weather;
  return weather;
}
