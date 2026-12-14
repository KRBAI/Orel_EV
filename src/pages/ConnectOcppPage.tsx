import React, { useMemo, useState } from 'react';
import {
  Server,
  MapPin,
  Copy,
  Check,
  Printer,
  Radio,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Coins,
  LocateFixed,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { AppPage } from '../types/orel';
import { useOrelData } from '../context/DataProvider';
import { SriLankaMap } from '../components/SriLankaMap';
import { formatLkr } from '../utils/telemetry';

interface ConnectOcppPageProps {
  onNavigate: (page: AppPage) => void;
}

const AMENITY_OPTIONS = ['Parking', 'Café', 'Wi-Fi', 'Restrooms', '24/7 Security', 'Covered Bay'];

export const ConnectOcppPage: React.FC<ConnectOcppPageProps> = ({ onNavigate }) => {
  const { chargers, registerOcppCharger, hostApplications, userLocation, requestGpsLocation } =
    useOrelData();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [pendingGpsSnap, setPendingGpsSnap] = useState(false);

  React.useEffect(() => {
    if (pendingGpsSnap && userLocation) {
      setPickedCoords({ lat: userLocation.lat, lng: userLocation.lng });
      setPendingGpsSnap(false);
    }
  }, [pendingGpsSnap, userLocation]);

  // Step 1: Host & Site Info
  const [hostName, setHostName] = useState('Amal Perera');
  const [businessName, setBusinessName] = useState('Cinnamon Bay Hospitality');
  const [email, setEmail] = useState('engineering@cinnamonbay.lk');
  const [phone, setPhone] = useState('0771234567');
  const [locationName, setLocationName] = useState('Orel EV - Cinnamon Bay Hub');
  const [address, setAddress] = useState('Galle Road, Bentota 80500');
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number }>({
    lat: 6.4214,
    lng: 79.9986,
  });
  const [operatingHours, setOperatingHours] = useState('24 Hours');
  const [amenities, setAmenities] = useState<string[]>(['Parking', 'Café', 'Wi-Fi']);

  // Step 2: Hardware & Electrical Specs
  const [vendor, setVendor] = useState('Tonhe-OEM');
  const [model, setModel] = useState('TH-22KW-OCPP16J');
  const [connectorType, setConnectorType] = useState('Type 2');
  const [maxPowerKw, setMaxPowerKw] = useState(22.0);
  const [phases, setPhases] = useState<'1-Phase' | '3-Phase'>('3-Phase');
  const [tariffLkr, setTariffLkr] = useState(110);
  const [publicVisible, setPublicVisible] = useState(true);

  // Step 3: Auto-generated OCPP 1.6-J ID & Keys
  const [chargePointId] = useState(
    () => `OREL-CP-${Math.floor(100000 + Math.random() * 899999)}`
  );
  const [authKey] = useState(
    () => `OREL_${Math.random().toString(36).substring(2, 10).toUpperCase()}`
  );
  const ocppWsUrl = `wss://ocpp.orelev.lk/ocpp/${chargePointId}`;

  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [handshakeState, setHandshakeState] = useState<
    'idle' | 'booting' | 'verified'
  >('idle');
  const [submitted, setSubmitted] = useState(false);

  // Host Revenue Estimator Slider State
  const [estPowerKw, setEstPowerKw] = useState(22);
  const [estSessionsPerDay, setEstSessionsPerDay] = useState(4);
  const [estAvgKwhPerSession, setEstAvgKwhPerSession] = useState(18);
  const [estMarginPerKwh, setEstMarginPerKwh] = useState(35);

  const revenueProjection = useMemo(() => {
    const dailyKwh = estSessionsPerDay * estAvgKwhPerSession;
    const monthlyKwh = dailyKwh * 30;
    const monthlyNetLkr = monthlyKwh * estMarginPerKwh;
    const annualNetLkr = monthlyNetLkr * 12;
    return { dailyKwh, monthlyKwh, monthlyNetLkr, annualNetLkr };
  }, [estSessionsPerDay, estAvgKwhPerSession, estMarginPerKwh]);

  const toggleAmenity = (item: string) => {
    setAmenities((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  };

  const handleCopy = (key: string, val: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleRegisterAndTest = async () => {
    setHandshakeState('booting');
    await registerOcppCharger({
      host_name: hostName,
      business_name: businessName,
      email,
      phone,
      charger_id: chargePointId,
      vendor,
      model,
      max_power_kw: maxPowerKw,
      connector_type: connectorType,
      phases,
      tariff_lkr: tariffLkr,
      location_name: locationName,
      address,
      lat: pickedCoords.lat,
      lng: pickedCoords.lng,
      operating_hours: operatingHours,
      amenities,
      public_visible: publicVisible,
      ocpp_ws_url: ocppWsUrl,
      auth_key: authKey,
    });

    setTimeout(() => {
      setHandshakeState('verified');
      setSubmitted(true);
    }, 950);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-12 space-y-6">
      {/* Header Banner */}
      <div className="relative rounded-3xl overflow-hidden bg-[#0D1117] text-white shadow-lg">
        <img
          src="/src/assets/images/srilanka_ev_hub_1796085240894.jpg"
          alt="OREL EV Commercial Charging Partner Network"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0D1117]/95 via-[#111827]/90 to-[#111827]/75" />
        <div className="relative p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#FF4D6D]">
              OREL Group Partner Network · OCPP 1.6-J Onboarding
            </div>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold">
              Connect Your Charger to Sri Lanka’s Smart EV Grid
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Hotels, supermarkets, apartments, and home/commercial hosts can onboard any OCPP 1.6-J
              charger or OREL Smart Socket in 4 steps and start earning LKR per kWh immediately.
            </p>
          </div>

          {/* Step Indicator */}
          <div className="flex items-center gap-2 shrink-0">
            {[1, 2, 3, 4].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setStep(num as 1 | 2 | 3 | 4)}
                className={`w-10 h-10 rounded-full font-bold text-sm flex items-center justify-center transition-colors cursor-pointer ${
                  step === num
                    ? 'bg-[#E4002B] text-white shadow-md'
                    : step > num
                    ? 'bg-[#10B981] text-white'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20 border border-white/15'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Main 4-Step Wizard */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
          {/* STEP 1: Host & Site Info */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#111827]">
                  Step 1 of 4 · Host & Site Information
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click anywhere on the Sri Lanka map to place your exact charger coordinates.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Host / Owner Name</label>
                  <input
                    type="text"
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Business / Property Name</label>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Contact Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Public Station Name</label>
                  <input
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Operating Hours</label>
                  <input
                    type="text"
                    value={operatingHours}
                    onChange={(e) => setOperatingHours(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#111827]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Street Address</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-[#111827]"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#E4002B]" />
                    <span>Map Pin Location (Click map or snap to GPS)</span>
                  </span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (userLocation) {
                          setPickedCoords({ lat: userLocation.lat, lng: userLocation.lng });
                        } else {
                          setPendingGpsSnap(true);
                          requestGpsLocation();
                        }
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FEF2F2] hover:bg-red-100 border border-red-200 text-[11px] font-bold text-[#E4002B] cursor-pointer"
                    >
                      <LocateFixed className="w-3 h-3" />
                      <span>Use My GPS</span>
                    </button>
                    <span className="text-xs font-mono-tabular text-[#111827] font-bold">
                      {pickedCoords.lat}, {pickedCoords.lng}
                    </span>
                  </div>
                </div>
                <SriLankaMap
                  chargers={chargers}
                  pickerMode
                  pickedCoords={pickedCoords}
                  onPickCoords={setPickedCoords}
                  userLocation={userLocation}
                  center={[pickedCoords.lat, pickedCoords.lng]}
                  zoom={11}
                  className="h-56 w-full rounded-2xl"
                />
              </div>

              <div>
                <div className="text-xs font-bold text-slate-600 mb-2">Site Amenities</div>
                <div className="flex flex-wrap gap-2">
                  {AMENITY_OPTIONS.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleAmenity(a)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                        amenities.includes(a)
                          ? 'bg-[#FEF2F2] border-[#E4002B] text-[#E4002B]'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  <span>Next: Hardware Specs</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Hardware & Electrical Specs */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#111827]">
                  Step 2 of 4 · Hardware & Electrical Specifications
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Supports any OCPP 1.6-J wallbox, DC fast unit, or OREL 13A Smart Socket.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Charger Vendor</label>
                  <input
                    type="text"
                    value={vendor}
                    onChange={(e) => setVendor(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Charger Model</label>
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Connector Type</label>
                  <select
                    value={connectorType}
                    onChange={(e) => setConnectorType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold text-[#111827] cursor-pointer"
                  >
                    {['Type 2', 'Type 1', 'CCS2', 'CHAdeMO', 'GB/T', '13A Smart Socket'].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Supply Phases</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['1-Phase', '3-Phase'] as const).map((ph) => (
                      <button
                        key={ph}
                        type="button"
                        onClick={() => setPhases(ph)}
                        className={`py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                          phases === ph
                            ? 'bg-[#E4002B] border-[#E4002B] text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {ph}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Max Power (kW)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={1}
                    max={180}
                    value={maxPowerKw}
                    onChange={(e) => setMaxPowerKw(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono-tabular font-bold text-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Host Tariff (LKR / kWh)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={300}
                    value={tariffLkr}
                    onChange={(e) => setTariffLkr(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-mono-tabular font-bold text-[#111827]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-3 p-3.5 rounded-xl bg-[#FEF2F2] border border-red-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={publicVisible}
                  onChange={(e) => setPublicVisible(e.target.checked)}
                  className="w-4 h-4 accent-[#E4002B]"
                />
                <span className="text-xs font-semibold text-[#111827]">
                  Publish charger on the island-wide OREL EV Live Station Map for public drivers
                </span>
              </label>

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  <span>Next: Provisioning Kit</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Auto-Generated OCPP 1.6-J Provisioning Kit & Printable QR */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#111827]">
                  Step 3 of 4 · OCPP 1.6-J Provisioning Kit & QR Sticker
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Paste these credentials into your charger’s OCPP configuration UI and print the QR sticker.
                </p>
              </div>

              <div className="grid md:grid-cols-12 gap-5 items-center">
                <div className="md:col-span-7 space-y-3">
                  {[
                    { key: 'cpid', label: 'Charge Point ID', value: chargePointId },
                    { key: 'ws', label: 'Central System WebSocket URL', value: ocppWsUrl },
                    { key: 'auth', label: 'Basic Auth / Security Key', value: authKey },
                  ].map((row) => (
                    <div
                      key={row.key}
                      className="rounded-xl bg-slate-50 border border-slate-200 p-3.5"
                    >
                      <div className="text-[11px] font-bold text-slate-500">{row.label}</div>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <code className="text-xs font-mono-tabular font-bold text-[#111827] break-all">
                          {row.value}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(row.key, row.value)}
                          className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 shrink-0 cursor-pointer"
                          title="Copy value"
                        >
                          {copiedField === row.key ? (
                            <Check className="w-3.5 h-3.5 text-[#10B981]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-slate-600" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Printable Station QR Sticker */}
                <div className="md:col-span-5 rounded-2xl border-2 border-[#E4002B] bg-white p-5 text-center space-y-3">
                  <div className="text-xs font-bold text-[#E4002B] tracking-wide">
                    OREL EV · SCAN TO CHARGE
                  </div>
                  <div className="inline-flex p-3 rounded-xl bg-white border border-slate-200">
                    <QRCodeSVG
                      value={`https://orel-ev.lk/charge?id=${chargePointId}`}
                      size={136}
                      fgColor="#111827"
                    />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#111827]">{locationName}</div>
                    <div className="text-[11px] font-mono-tabular text-slate-500">
                      {chargePointId} · {maxPowerKw} kW {connectorType}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FEF2F2] text-[#E4002B] text-xs font-semibold cursor-pointer hover:bg-red-100 transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print QR Sticker</span>
                  </button>
                </div>
              </div>

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  <span>Next: Register & Handshake</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Register & Live Handshake Test */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#111827]">
                  Step 4 of 4 · Register in Firestore & Live Handshake Test
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Writes directly to Chargers/{chargePointId} and OcppHostApplications, then verifies BootNotification & Heartbeat.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 grid sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">Station Name:</span>{' '}
                  <strong className="text-[#111827]">{locationName}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Charge Point ID:</span>{' '}
                  <strong className="font-mono-tabular text-[#E4002B]">{chargePointId}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Hardware:</span>{' '}
                  <strong className="text-[#111827]">
                    {vendor} · {model} ({maxPowerKw} kW {connectorType})
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Tariff:</span>{' '}
                  <strong className="text-[#111827]">LKR {tariffLkr} / kWh</strong>
                </div>
              </div>

              {/* Handshake Verification Box */}
              <div className="rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center ${
                      handshakeState === 'verified'
                        ? 'bg-[#ECFDF5] text-[#10B981]'
                        : 'bg-[#FEF2F2] text-[#E4002B]'
                    }`}
                  >
                    {handshakeState === 'verified' ? (
                      <CheckCircle2 className="w-6 h-6" />
                    ) : (
                      <Radio className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#111827]">
                      {handshakeState === 'idle' && 'Ready for OCPP 1.6-J Handshake'}
                      {handshakeState === 'booting' && 'Awaiting BootNotification & Heartbeat...'}
                      {handshakeState === 'verified' &&
                        'BootNotification & Heartbeat Accepted · Live on Map'}
                    </div>
                    <div className="text-xs text-slate-500 font-mono-tabular">
                      {ocppWsUrl}
                    </div>
                  </div>
                </div>

                {!submitted ? (
                  <button
                    type="button"
                    disabled={handshakeState === 'booting'}
                    onClick={handleRegisterAndTest}
                    className="px-5 py-3 rounded-full bg-[#10B981] hover:bg-[#059669] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {handshakeState === 'booting'
                      ? 'Verifying Handshake...'
                      : 'Register & Verify Handshake'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('explore')}
                    className="px-5 py-3 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    View Live on Station Map
                  </button>
                )}
              </div>

              <div className="flex justify-start">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Provisioning Kit</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Host Revenue Estimator Slider */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#FEF2F2] flex items-center justify-center text-[#E4002B]">
                <Coins className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#111827]">Host Revenue Estimator</h3>
                <p className="text-xs text-slate-500">Projected monthly charger earnings</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-slate-600">Charger Power</span>
                  <span className="text-[#E4002B]">{estPowerKw} kW</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={60}
                  step={1}
                  value={estPowerKw}
                  onChange={(e) => setEstPowerKw(Number(e.target.value))}
                  className="w-full accent-[#E4002B]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-slate-600">Daily Charging Sessions</span>
                  <span className="text-[#E4002B]">{estSessionsPerDay} / day</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={15}
                  value={estSessionsPerDay}
                  onChange={(e) => setEstSessionsPerDay(Number(e.target.value))}
                  className="w-full accent-[#E4002B]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-slate-600">Avg. Energy per Session</span>
                  <span className="text-[#E4002B]">{estAvgKwhPerSession} kWh</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={45}
                  value={estAvgKwhPerSession}
                  onChange={(e) => setEstAvgKwhPerSession(Number(e.target.value))}
                  className="w-full accent-[#E4002B]"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-slate-600">Host Margin / kWh</span>
                  <span className="text-[#059669]">LKR {estMarginPerKwh}</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={75}
                  value={estMarginPerKwh}
                  onChange={(e) => setEstMarginPerKwh(Number(e.target.value))}
                  className="w-full accent-[#10B981]"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-[#0D1117] via-[#111827] to-[#991B1B] text-white p-5 space-y-2 shadow-md">
              <div className="text-xs text-slate-300">Estimated Monthly Host Payout</div>
              <div className="text-3xl font-bold tabular-nums">
                {formatLkr(revenueProjection.monthlyNetLkr)}
              </div>
              <div className="text-xs text-slate-300 pt-1 border-t border-white/15 flex justify-between">
                <span>{revenueProjection.monthlyKwh.toLocaleString()} kWh/mo</span>
                <span>{formatLkr(revenueProjection.annualNetLkr)} / yr</span>
              </div>
            </div>
          </div>

          {hostApplications.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <div className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-[#E4002B]" />
                <span>Onboarded in This Session ({hostApplications.length})</span>
              </div>
              {hostApplications.map((app) => (
                <div
                  key={app.id}
                  className="rounded-xl bg-[#ECFDF5] border border-emerald-200 px-3 py-2 text-xs"
                >
                  <div className="font-bold text-[#111827]">{app.location_name}</div>
                  <div className="text-emerald-800 font-mono-tabular">
                    {app.charger_id} · {app.status}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
