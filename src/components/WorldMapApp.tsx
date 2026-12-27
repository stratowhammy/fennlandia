import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Decimal from 'decimal.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bot,
  Briefcase,
  Building2,
  Coins,
  Download,
  Eraser,
  Factory,
  FolderOpen,
  Hand,
  HelpCircle,
  Home,
  Landmark,
  Map as MapIcon,
  Maximize2,
  MessageSquare,
  Mountain,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Sparkles,
  Store,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CurrencyCode, PlatformUser } from '../api/client';
import {
  apiBuyWorldProperty,
  apiChatWithMayor,
  apiCollectRegionCycle,
  apiDeleteWorldProperty,
  apiDownloadCurrentWorldBackup,
  apiDownloadServerWorldBackup,
  apiFetchServerSc2kDat,
  apiGetAdminMayors,
  apiGetRegionMayor,
  apiGetWorldMap,
  apiListWorldBackups,
  apiPaintWorldTerrain,
  apiPayMayor,
  apiPlopWorldBuilding,
  apiRestoreServerWorldBackup,
  apiSaveWorldBackup,
  apiSeedStarterCity,
  apiSetWorldPropertyListing,
  apiUpdateAdminMayor,
  apiUpdateDeepSeekConfig,
  apiUpdateWorldProperty,
  apiUpdateWorldRegion,
  apiUploadRestoreWorldBackup,
  apiUploadServerSc2kDat,
  type AdminMayorRow,
  type DeepSeekConfigState,
  type RegionMayorState,
  type WorldMapBackupMeta,
  type WorldMapState,
  type WorldProperty,
  type WorldRegion,
} from '../api/worldMapClient';
import {
  getBuildingByTileId,
  OPENSC2K_BUILDINGS,
  OPENSC2K_TERRAIN_TILES,
  WORLD_SIZE,
  type WorldPropertyCategory,
} from '../worldmap/opensc2kCatalog';
import {
  getRegionIdForCoord,
  gridToIso,
  isoToGrid,
  rotateGridCoord,
  unrotateGridCoord,
  type MapRotation,
} from '../worldmap/isoMath';
import {
  renderMiniMapCanvas,
  renderWorldMapCanvas,
  type RenderActiveTool,
} from '../worldmap/isoRenderer';
import { getBuildingPreviewDataUrl } from '../worldmap/sc2kPixelSprites';
import {
  decodeOpenSC2KPackFiles,
  decodeSc2kBufferToTextureMap,
  type SpriteTextureMap,
} from '../worldmap/opensc2kImporter';
import {
  clearImportedSpritePack,
  loadImportedSpritePack,
  saveImportedSpritePack,
} from '../worldmap/spriteStore';
import { computeDynamicPropertyValuation } from '../worldmap/worldPricing';
import './worldMap.css';

interface WorldMapAppProps {
  user: PlatformUser;
  mode: 'admin' | 'student';
  onBack?: () => void;
  onWalletsUpdated?: (wallets: Record<CurrencyCode, number>, platformPoints?: number) => void;
}

type SubPaletteCat = 'terrain' | WorldPropertyCategory | null;

const CATEGORY_LABEL: Record<WorldPropertyCategory, string> = {
  house: 'House',
  apartment: 'Apartment',
  business: 'Business',
  factory: 'Factory',
  civic: 'Public Building',
};

function defaultPriceForRegion(region: WorldRegion | undefined, category: WorldPropertyCategory): number {
  if (!region) return 0;
  switch (category) {
    case 'house': return Number(region.default_house_price);
    case 'apartment': return Number(region.default_apartment_price);
    case 'business': return Number(region.default_business_price);
    case 'factory': return Number(region.default_factory_price);
    default: return 0;
  }
}

export const WorldMapApp: React.FC<WorldMapAppProps> = ({
  user,
  mode,
  onBack,
  onWalletsUpdated,
}) => {
  const isAdmin = mode === 'admin';
  const [world, setWorld] = useState<WorldMapState | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Camera & View state
  const [zoom, setZoom] = useState(0.75);
  const [pan, setPan] = useState({ x: 0, y: 20 });
  const [rotation, setRotation] = useState<MapRotation>(0);
  const [animTick, setAnimTick] = useState(0);
  const [showRegions, setShowRegions] = useState(true);
  const [showOwnership, setShowOwnership] = useState(true);
  const [showMiniMap, setShowMiniMap] = useState(true);
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number } | null>(null);
  const [focusedRegionId, setFocusedRegionId] = useState<string>('all');

  // Imported OpenSC2K / LARGE.DAT sprites
  const [importedSprites, setImportedSprites] = useState<SpriteTextureMap | undefined>(undefined);
  const [importedPackName, setImportedPackName] = useState<string | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);

  // Admin Backups & Restore modal state
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [serverBackups, setServerBackups] = useState<WorldMapBackupMeta[]>([]);
  const [backupLabel, setBackupLabel] = useState('');

  // Admin Mayors & DeepSeek AI modal state
  const [showMayorsAdminModal, setShowMayorsAdminModal] = useState(false);
  const [adminMayors, setAdminMayors] = useState<AdminMayorRow[]>([]);
  const [aiConfig, setAiConfig] = useState<DeepSeekConfigState>({
    configured: false,
    model: 'deepseek-4.1-flash',
    maskedKey: null,
  });
  const [apiKeyDraft, setApiKeyDraft] = useState('');
  const [aiModelDraft, setAiModelDraft] = useState('deepseek-4.1-flash');

  // Student Talk to Mayor modal state
  const [showMayorChatModal, setShowMayorChatModal] = useState(false);
  const [mayorRegionId, setMayorRegionId] = useState<'region-1' | 'region-2' | 'region-3' | 'region-4'>('region-1');
  const [mayorState, setMayorState] = useState<RegionMayorState | null>(null);
  const [mayorPromptInput, setMayorPromptInput] = useState('');
  const [mayorPayCurrency, setMayorPayCurrency] = useState('PRV');
  const [mayorPayAmount, setMayorPayAmount] = useState('');
  const [mayorPayPurpose, setMayorPayPurpose] = useState<'donation' | 'bribe' | 'fee'>('donation');
  const [mayorChatBusy, setMayorChatBusy] = useState(false);
  const [mayorChatNotice, setMayorChatNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [showMayorPaymentPanel, setShowMayorPaymentPanel] = useState(false);
  const [mayorMeetingEnded, setMayorMeetingEnded] = useState(false);

  // Tool & Floating Windows
  const [activeTool, setActiveTool] = useState<RenderActiveTool>({ kind: 'inspect' });
  const [openSubPalette, setOpenSubPalette] = useState<SubPaletteCat>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [showRegionsWindow, setShowRegionsWindow] = useState(false);
  const [studentDrawer, setStudentDrawer] = useState<'none' | 'market' | 'mine'>('none');
  const [customPlopPrice, setCustomPlopPrice] = useState('');
  const [customPlopName, setCustomPlopName] = useState('');

  // Admin Region Governance draft
  const [editingRegionId, setEditingRegionId] = useState<'region-1' | 'region-2' | 'region-3' | 'region-4'>('region-1');
  const [regionDraft, setRegionDraft] = useState({
    name: '',
    description: '',
    propertyTaxRate: '2',
    salesTaxRate: '3',
    incomeTaxRate: '4',
    defaultHousePrice: '150',
    defaultApartmentPrice: '420',
    defaultBusinessPrice: '600',
    defaultFactoryPrice: '850',
    greenTaxCredit: false,
    industrialCap: false,
    buildingPermits: false,
  });

  // Admin Property Inspector draft
  const [propDraft, setPropDraft] = useState({
    customName: '',
    purchasePriceDelta: '',
    baseYieldDelta: '',
    forSale: true,
    ownerAccount: '',
  });

  // Student Market Filters
  const [marketRegionFilter, setMarketRegionFilter] = useState('all');
  const [marketCatFilter, setMarketCatFilter] = useState('all');
  const [listingPriceInput, setListingPriceInput] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniMapRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    mode: 'pan' | 'paint';
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    paintedKeys: Set<string>;
  }>({ active: false, mode: 'pan', startX: 0, startY: 0, origPanX: 0, origPanY: 0, paintedKeys: new Set() });

  const flash = useCallback((kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => setNotice(null), 5000);
  }, []);

  const refreshWorld = useCallback(async () => {
    const data = await apiGetWorldMap();
    setWorld(data);
    if (data.viewerDeltaBalance !== null && onWalletsUpdated) {
      onWalletsUpdated(
        {
          ...(user.wallets ?? { phi: 0, alpha: 0, delta: 0, zeta: 0, omega: 0, sigma: 0 }),
          delta: data.viewerDeltaBalance,
        },
        Math.round(data.viewerDeltaBalance)
      );
    }
    return data;
  }, [onWalletsUpdated, user.wallets]);

  useEffect(() => {
    setLoading(true);
    refreshWorld()
      .catch((err) => flash('err', err instanceof Error ? err.message : 'Failed to load world map.'))
      .finally(() => setLoading(false));

    // Restore cached OpenSC2K / SC2000.DAT sprites, or auto-load from local server runtime data/SC2000.DAT
    loadImportedSpritePack()
      .then(async (cached) => {
        if (cached && cached.sprites.size > 0) {
          setImportedSprites(cached.sprites);
          setImportedPackName(`${cached.packName} (${cached.count})`);
          return;
        }
        const serverBuf = await apiFetchServerSc2kDat();
        if (!serverBuf) return;
        const decoded = decodeSc2kBufferToTextureMap(serverBuf, 'SC2000.DAT');
        if (decoded.sprites.size > 0) {
          setImportedSprites(decoded.sprites);
          setImportedPackName(`${decoded.packName} (${decoded.count})`);
        }
      })
      .catch(() => {});
  }, []);

  // Gentle ~10fps animation loop for water shimmer, factory smoke, turbines, and road cars
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setAnimTick((t) => (t + 1) % 10000);
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  // Keyboard controls: WASD/Arrows pan, Q/E rotate 90°, +/- zoom, Esc Query
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setPan((p) => ({ ...p, x: p.x + 48 }));
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setPan((p) => ({ ...p, x: p.x - 48 }));
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') setPan((p) => ({ ...p, y: p.y + 40 }));
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') setPan((p) => ({ ...p, y: p.y - 40 }));
      else if (e.key === 'q' || e.key === 'Q') setRotation((r) => (((r + 3) % 4) as MapRotation));
      else if (e.key === 'e' || e.key === 'E') setRotation((r) => (((r + 1) % 4) as MapRotation));
      else if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(2.0, Number((z * 1.15).toFixed(2))));
      else if (e.key === '-') setZoom((z) => Math.max(0.4, Number((z * 0.87).toFixed(2))));
      else if (e.key === 'Escape') {
        setActiveTool({ kind: 'inspect' });
        setOpenSubPalette(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const regions = world?.regions ?? [];
  const properties = world?.properties ?? [];
  const terrainTiles = world?.terrainTiles ?? [];
  const regionMap = useMemo(() => new Map(regions.map((r) => [r.id, r])), [regions]);
  const selectedProperty = useMemo(
    () => properties.find((p) => p.id === selectedPropertyId) ?? null,
    [properties, selectedPropertyId]
  );
  const editingRegion = regionMap.get(editingRegionId);

  useEffect(() => {
    if (!editingRegion) return;
    let ords: Record<string, boolean> = {};
    try {
      ords = JSON.parse(editingRegion.ordinances_json || '{}');
    } catch {
      ords = {};
    }
    setRegionDraft({
      name: editingRegion.name,
      description: editingRegion.description,
      propertyTaxRate: String(editingRegion.property_tax_rate),
      salesTaxRate: String(editingRegion.sales_tax_rate),
      incomeTaxRate: String(editingRegion.income_tax_rate),
      defaultHousePrice: String(editingRegion.default_house_price),
      defaultApartmentPrice: String(editingRegion.default_apartment_price),
      defaultBusinessPrice: String(editingRegion.default_business_price),
      defaultFactoryPrice: String(editingRegion.default_factory_price),
      greenTaxCredit: Boolean(ords.greenTaxCredit),
      industrialCap: Boolean(ords.industrialCap),
      buildingPermits: Boolean(ords.buildingPermits),
    });
  }, [editingRegion?.id, editingRegion?.updated_at]);

  useEffect(() => {
    if (!selectedProperty) return;
    setPropDraft({
      customName: selectedProperty.custom_name,
      purchasePriceDelta: String(selectedProperty.purchase_price_delta),
      baseYieldDelta: String(selectedProperty.base_yield_delta),
      forSale: selectedProperty.for_sale === 1,
      ownerAccount: selectedProperty.owner_account ?? '',
    });
    setListingPriceInput(String(selectedProperty.purchase_price_delta));
  }, [selectedProperty?.id, selectedProperty?.updated_at]);

  // Draw main isometric canvas
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const width = wrap.clientWidth || 1000;
    const height = wrap.clientHeight || 640;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }
    renderWorldMapCanvas(ctx, {
      width,
      height,
      dpr,
      panX: pan.x,
      panY: pan.y,
      zoom,
      rotation,
      animTick,
      regions,
      terrainTiles,
      properties,
      viewerAccount: user.accountNumber,
      selectedPropertyId,
      showRegions,
      showOwnership,
      hoverCoord,
      activeTool: isAdmin ? activeTool : { kind: 'inspect' },
      importedSprites,
    });
  }, [pan, zoom, rotation, animTick, regions, terrainTiles, properties, user.accountNumber, selectedPropertyId, showRegions, showOwnership, hoverCoord, activeTool, isAdmin, importedSprites]);

  // Draw Mini-Map canvas
  const drawMiniMap = useCallback(() => {
    if (!showMiniMap) return;
    const mini = miniMapRef.current;
    if (!mini) return;
    const ctx = mini.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (mini.width !== 160 * dpr || mini.height !== 160 * dpr) {
      mini.width = 160 * dpr;
      mini.height = 160 * dpr;
    }
    const centerIso = isoToGrid(-pan.x / zoom, (320 - 46 - pan.y) / zoom);
    renderMiniMapCanvas(ctx, {
      width: 160,
      height: 160,
      dpr,
      rotation,
      regions,
      terrainTiles,
      properties,
      viewerAccount: user.accountNumber,
      viewportNorm: {
        cx: Math.max(0, Math.min(1, centerIso.x / WORLD_SIZE)),
        cy: Math.max(0, Math.min(1, centerIso.y / WORLD_SIZE)),
        w: Math.min(1, 0.55 / zoom),
        h: Math.min(1, 0.45 / zoom),
      },
    });
  }, [showMiniMap, pan, zoom, rotation, regions, terrainTiles, properties, user.accountNumber]);

  useEffect(() => {
    draw();
    drawMiniMap();
  }, [draw, drawMiniMap]);

  useEffect(() => {
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [draw]);

  const screenToGrid = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const lx = clientX - rect.left;
    const ly = clientY - rect.top;
    const worldX = (lx - rect.width / 2 - pan.x) / zoom;
    const worldY = (ly - 46 - pan.y) / zoom;
    const rCoord = isoToGrid(worldX, worldY);
    if (rCoord.x < 0 || rCoord.x >= WORLD_SIZE || rCoord.y < 0 || rCoord.y >= WORLD_SIZE) return null;
    return unrotateGridCoord(rCoord.x, rCoord.y, rotation, 1);
  };

  const focusGridCoord = (wx: number, wy: number, targetZoom = 1.0) => {
    const wrap = wrapRef.current;
    const h = wrap?.clientHeight || 640;
    const r = rotateGridCoord(wx, wy, rotation, 1);
    const iso = gridToIso(r.x + 0.5, r.y + 0.5);
    setZoom(targetZoom);
    setPan({
      x: -iso.sx * targetZoom,
      y: h / 2 - 46 - iso.sy * targetZoom,
    });
  };

  const focusRegion = (regionId: string) => {
    setFocusedRegionId(regionId);
    if (regionId === 'all') {
      setZoom(0.65);
      setPan({ x: 0, y: 20 });
      return;
    }
    const r = regionMap.get(regionId as 'region-1');
    if (!r) return;
    if (isAdmin) setEditingRegionId(r.id);
    focusGridCoord((r.min_x + r.max_x + 1) / 2, (r.min_y + r.max_y + 1) / 2, 0.98);
  };

  const focusProperty = (prop: WorldProperty) => {
    setSelectedPropertyId(prop.id);
    focusGridCoord(prop.x + prop.footprint_size / 2, prop.y + prop.footprint_size / 2, Math.max(zoom, 1.05));
    setStudentDrawer('none');
  };

  const handleMiniMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rx = Math.max(0, Math.min(WORLD_SIZE - 1, Math.floor(((e.clientX - rect.left) / rect.width) * WORLD_SIZE)));
    const ry = Math.max(0, Math.min(WORLD_SIZE - 1, Math.floor(((e.clientY - rect.top) / rect.height) * WORLD_SIZE)));
    const w = unrotateGridCoord(rx, ry, rotation, 1);
    focusGridCoord(w.x, w.y, zoom);
  };

  const findPropertyAt = (gx: number, gy: number) =>
    properties.find(
      (p) => gx >= p.x && gx < p.x + p.footprint_size && gy >= p.y && gy < p.y + p.footprint_size
    ) ?? null;

  const applyMapToolAt = async (gx: number, gy: number) => {
    if (!isAdmin) return;
    try {
      if (activeTool.kind === 'terrain') {
        await apiPaintWorldTerrain([
          { x: gx, y: gy, terrainType: activeTool.terrainType, opensc2kTileId: activeTool.tileId },
        ]);
        await refreshWorld();
      } else if (activeTool.kind === 'bulldoze') {
        await apiPaintWorldTerrain([
          { x: gx, y: gy, terrainType: 'grass', opensc2kTileId: 256, bulldoze: true },
        ]);
        await refreshWorld();
      } else if (activeTool.kind === 'raise') {
        await apiPaintWorldTerrain([
          { x: gx, y: gy, terrainType: 'grass', opensc2kTileId: 256, elevationDelta: 1 },
        ]);
        await refreshWorld();
      } else if (activeTool.kind === 'lower') {
        await apiPaintWorldTerrain([
          { x: gx, y: gy, terrainType: 'grass', opensc2kTileId: 256, elevationDelta: -1 },
        ]);
        await refreshWorld();
      }
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleCanvasPointerDown = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 1 || e.button === 2 || (isAdmin && activeTool.kind === 'pan')) {
      dragStateRef.current = {
        active: true,
        mode: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
        paintedKeys: new Set(),
      };
      return;
    }

    const coord = screenToGrid(e.clientX, e.clientY);
    if (!coord) return;

    if (!isAdmin || activeTool.kind === 'inspect') {
      const hit = findPropertyAt(coord.x, coord.y);
      if (hit) {
        setSelectedPropertyId(hit.id);
      } else {
        setSelectedPropertyId(null);
        dragStateRef.current = {
          active: true,
          mode: 'pan',
          startX: e.clientX,
          startY: e.clientY,
          origPanX: pan.x,
          origPanY: pan.y,
          paintedKeys: new Set(),
        };
      }
      return;
    }

    if (
      activeTool.kind === 'terrain' ||
      activeTool.kind === 'bulldoze' ||
      activeTool.kind === 'raise' ||
      activeTool.kind === 'lower'
    ) {
      dragStateRef.current = {
        active: true,
        mode: 'paint',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
        paintedKeys: new Set([`${coord.x},${coord.y}`]),
      };
      await applyMapToolAt(coord.x, coord.y);
      return;
    }

    if (activeTool.kind === 'building') {
      try {
        setBusy(true);
        const res = await apiPlopWorldBuilding({
          opensc2kTileId: activeTool.def.tileId,
          x: coord.x,
          y: coord.y,
          customName: customPlopName.trim() || undefined,
          purchasePriceDelta: customPlopPrice.trim() ? Number(customPlopPrice) : undefined,
        });
        setSelectedPropertyId(res.property.id);
        flash('ok', `Placed ${res.property.custom_name} at (${coord.x}, ${coord.y}).`);
        await refreshWorld();
      } catch (err) {
        flash('err', err instanceof Error ? err.message : 'Could not place building.');
      } finally {
        setBusy(false);
      }
    }
  };

  const handleCanvasPointerMove = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    const coord = screenToGrid(e.clientX, e.clientY);
    setHoverCoord(coord);

    const ds = dragStateRef.current;
    if (!ds.active) return;
    if (ds.mode === 'pan') {
      setPan({
        x: ds.origPanX + (e.clientX - ds.startX),
        y: ds.origPanY + (e.clientY - ds.startY),
      });
    } else if (ds.mode === 'paint' && coord) {
      const key = `${coord.x},${coord.y}`;
      if (!ds.paintedKeys.has(key)) {
        ds.paintedKeys.add(key);
        await applyMapToolAt(coord.x, coord.y);
      }
    }
  };

  const handleCanvasPointerUp = () => {
    dragStateRef.current.active = false;
  };

  const handleCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.4, Math.min(2.0, Number((z * factor).toFixed(3)))));
  };

  const handleSaveRegion = async (applyDefaultsToUnowned: boolean) => {
    if (!editingRegion) return;
    setBusy(true);
    try {
      await apiUpdateWorldRegion(editingRegion.id, {
        name: regionDraft.name,
        description: regionDraft.description,
        propertyTaxRate: Number(regionDraft.propertyTaxRate),
        salesTaxRate: Number(regionDraft.salesTaxRate),
        incomeTaxRate: Number(regionDraft.incomeTaxRate),
        defaultHousePrice: Number(regionDraft.defaultHousePrice),
        defaultApartmentPrice: Number(regionDraft.defaultApartmentPrice),
        defaultBusinessPrice: Number(regionDraft.defaultBusinessPrice),
        defaultFactoryPrice: Number(regionDraft.defaultFactoryPrice),
        ordinances: {
          greenTaxCredit: regionDraft.greenTaxCredit,
          industrialCap: regionDraft.industrialCap,
          buildingPermits: regionDraft.buildingPermits,
        },
        applyDefaultsToUnowned,
      });
      flash(
        'ok',
        applyDefaultsToUnowned
          ? `Saved ${regionDraft.name} and updated prices on all unowned buildings.`
          : `Saved governance & tax settings for ${regionDraft.name}.`
      );
      await refreshWorld();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to save region.');
    } finally {
      setBusy(false);
    }
  };

  const handleSeedStarter = async () => {
    const targetId = focusedRegionId !== 'all' ? focusedRegionId : editingRegionId;
    setBusy(true);
    try {
      const r = await apiSeedStarterCity(targetId);
      flash('ok', `Generated starter city layout (${r.placedCount} buildings placed).`);
      await refreshWorld();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not generate starter city.');
    } finally {
      setBusy(false);
    }
  };

  const handleCollectCycle = async () => {
    if (!editingRegion) return;
    setBusy(true);
    try {
      const r = await apiCollectRegionCycle(editingRegion.id);
      flash(
        'ok',
        `${editingRegion.name} cycle complete: ${r.propertiesProcessed} properties settled, Δ${r.totalTaxCollectedDelta.toFixed(2)} taxes collected.`
      );
      await refreshWorld();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Cycle settlement failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateProperty = async () => {
    if (!selectedProperty) return;
    setBusy(true);
    try {
      await apiUpdateWorldProperty(selectedProperty.id, {
        customName: propDraft.customName,
        purchasePriceDelta: Number(propDraft.purchasePriceDelta),
        baseYieldDelta: Number(propDraft.baseYieldDelta),
        forSale: propDraft.forSale,
        ownerAccount: propDraft.ownerAccount.trim() || null,
      });
      flash('ok', `Updated ${propDraft.customName}.`);
      await refreshWorld();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Property update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProperty = async () => {
    if (!selectedProperty) return;
    setBusy(true);
    try {
      await apiDeleteWorldProperty(selectedProperty.id);
      setSelectedPropertyId(null);
      flash('ok', `Removed ${selectedProperty.custom_name}.`);
      await refreshWorld();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not delete property.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockDynamicPrice = async () => {
    if (!selectedProperty) return;
    setBusy(true);
    try {
      await apiUpdateWorldProperty(selectedProperty.id, { customPriceLocked: false });
      flash('ok', `${selectedProperty.custom_name} now uses dynamic location pricing.`);
      await refreshWorld();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not unlock dynamic pricing.');
    } finally {
      setBusy(false);
    }
  };

  const handleBuyProperty = async (prop: WorldProperty) => {
    setBusy(true);
    try {
      const res = await apiBuyWorldProperty(prop.id);
      flash(
        'ok',
        `Purchased ${res.property.custom_name} for Δ${res.totalPaidDelta.toFixed(2)} (includes Δ${res.salesTaxDelta.toFixed(2)} sales tax).`
      );
      await refreshWorld();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Purchase failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleListing = async (prop: WorldProperty, forSale: boolean) => {
    setBusy(true);
    try {
      await apiSetWorldPropertyListing(
        prop.id,
        forSale,
        forSale ? Number(listingPriceInput || prop.purchase_price_delta) : undefined
      );
      flash('ok', forSale ? `${prop.custom_name} is now listed for sale.` : `Removed ${prop.custom_name} from sale.`);
      await refreshWorld();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Listing update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const decoded = await decodeOpenSC2KPackFiles(files);
      setImportedSprites(decoded.sprites);
      setImportedPackName(`${decoded.packName} (${decoded.count})`);
      await saveImportedSpritePack(decoded.packName, decoded.pngBlobs);
      if (isAdmin && decoded.dosDatFile) {
        try {
          await apiUploadServerSc2kDat(decoded.dosDatFile);
        } catch {
          // Local browser cache is still populated
        }
      }
      flash('ok', `Loaded ${decoded.count} authentic sprites from ${decoded.packName}.`);
      setShowImportModal(false);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not import SC2K assets.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleClearImportedSprites = async () => {
    await clearImportedSpritePack();
    setImportedSprites(undefined);
    setImportedPackName(null);
    flash('ok', 'Reset to built-in SimCity 2000-style pixel-art sprites.');
  };

  // ---- Backups & Restore Handlers (Admin) ----
  const openBackupModal = async () => {
    setShowBackupModal(true);
    try {
      const res = await apiListWorldBackups();
      setServerBackups(res.backups);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not load backups.');
    }
  };

  const handleSaveServerBackup = async () => {
    setBusy(true);
    try {
      const res = await apiSaveWorldBackup(backupLabel.trim() || undefined);
      setServerBackups(res.backups);
      setBackupLabel('');
      flash('ok', 'Saved server backup (keeping 5 most recent).');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to save backup.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreServerBackup = async (backupId: string, label: string) => {
    setBusy(true);
    try {
      const res = await apiRestoreServerWorldBackup(backupId);
      await refreshWorld();
      flash('ok', `Reverted map to "${label}" (${res.propertiesRestored} properties restored).`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Restore failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const res = await apiUploadRestoreWorldBackup(parsed);
      await refreshWorld();
      flash(
        'ok',
        `Restored map from uploaded file (${res.propertiesRestored} properties, ${res.terrainRestored} terrain tiles).`
      );
      setShowBackupModal(false);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not restore backup file.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  // ---- Admin Mayors & DeepSeek AI Handlers ----
  const openMayorsAdminModal = async () => {
    setShowMayorsAdminModal(true);
    try {
      const res = await apiGetAdminMayors();
      setAdminMayors(res.mayors);
      setAiConfig(res.aiConfig);
      setAiModelDraft(res.aiConfig.model || 'deepseek-4.1-flash');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not load mayor settings.');
    }
  };

  const handleSaveAiConfig = async (clearKey = false) => {
    setBusy(true);
    try {
      const res = await apiUpdateDeepSeekConfig(
        clearKey ? { clearKey: true, model: aiModelDraft } : { apiKey: apiKeyDraft, model: aiModelDraft }
      );
      setAiConfig(res.aiConfig);
      setApiKeyDraft('');
      flash('ok', clearKey ? 'Cleared DeepSeek API key.' : `Saved DeepSeek config (${res.aiConfig.model}).`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Failed to save AI config.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleMayorAi = async (regionId: string, aiEnabled: boolean) => {
    setBusy(true);
    try {
      await apiUpdateAdminMayor(regionId, { aiEnabled });
      const res = await apiGetAdminMayors();
      setAdminMayors(res.mayors);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not update mayor.');
    } finally {
      setBusy(false);
    }
  };

  // ---- Student Talk to Mayor Handlers ----
  const loadMayorState = useCallback(async (regionId: 'region-1' | 'region-2' | 'region-3' | 'region-4') => {
    setMayorChatNotice(null);
    try {
      const data = await apiGetRegionMayor(regionId);
      setMayorState(data);
    } catch (err) {
      setMayorChatNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Could not load mayor.' });
    }
  }, []);

  const openMayorChat = async (preferredRegionId?: 'region-1' | 'region-2' | 'region-3' | 'region-4') => {
    const firstHouse = properties.find((p) => p.owner_account === user.accountNumber && p.category === 'house');
    const targetRegion =
      preferredRegionId ??
      ((firstHouse?.region_id as 'region-1' | 'region-2' | 'region-3' | 'region-4') || 'region-1');
    setMayorRegionId(targetRegion);
    setShowMayorPaymentPanel(false);
    setMayorMeetingEnded(false);
    setShowMayorChatModal(true);
    await loadMayorState(targetRegion);
  };

  const handleSendMayorPrompt = async (payload: { presetId?: string; message?: string }) => {
    setMayorChatBusy(true);
    setMayorChatNotice(null);
    try {
      const res = await apiChatWithMayor(mayorRegionId, payload);
      setMayorPromptInput('');
      setMayorState((prev) => (prev ? { ...prev, messages: res.messages } : prev));
      setMayorMeetingEnded(Boolean(res.meetingEnded));
      setShowMayorPaymentPanel(Boolean(res.showPaymentPanel) && !res.meetingEnded);
    } catch (err) {
      setMayorChatNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Could not send message.' });
    } finally {
      setMayorChatBusy(false);
    }
  };

  const handlePayMayor = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(mayorPayAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setMayorChatNotice({ kind: 'err', text: 'Enter a positive payment amount.' });
      return;
    }
    setMayorChatBusy(true);
    setMayorChatNotice(null);
    try {
      const res = await apiPayMayor(mayorRegionId, {
        currency: mayorPayCurrency,
        amount: amt,
        purpose: mayorPayPurpose,
      });
      setMayorPayAmount('');
      setShowMayorPaymentPanel(false);
      setMayorChatNotice({ kind: 'ok', text: `Sent ${res.amount} ${res.currency}.` });
      await loadMayorState(mayorRegionId);
      await refreshWorld();
    } catch (err) {
      setMayorChatNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Payment failed.' });
    } finally {
      setMayorChatBusy(false);
    }
  };

  const myProperties = useMemo(
    () => properties.filter((p) => p.owner_account === user.accountNumber),
    [properties, user.accountNumber]
  );

  const marketListings = useMemo(
    () =>
      properties.filter((p) => {
        if (p.category === 'civic' || p.for_sale !== 1) return false;
        if (marketRegionFilter !== 'all' && p.region_id !== marketRegionFilter) return false;
        if (marketCatFilter !== 'all' && p.category !== marketCatFilter) return false;
        return true;
      }),
    [properties, marketRegionFilter, marketCatFilter]
  );

  const hoverRegionId = hoverCoord ? getRegionIdForCoord(hoverCoord.x, hoverCoord.y) : null;
  const hoverRegion = hoverRegionId ? regionMap.get(hoverRegionId) : undefined;
  const selectedRegion = selectedProperty ? regionMap.get(selectedProperty.region_id as 'region-1') : undefined;
  const selectedValuation = useMemo(() => {
    if (!selectedProperty || !selectedRegion || selectedProperty.category === 'civic') return null;
    return computeDynamicPropertyValuation(selectedProperty, selectedRegion, properties, terrainTiles);
  }, [selectedProperty, selectedRegion, properties, terrainTiles]);
  const selectedTaxBreakdown = useMemo(() => {
    if (!selectedProperty || !selectedRegion) return null;
    const price = new Decimal(selectedProperty.purchase_price_delta);
    const tax = price.mul(selectedRegion.sales_tax_rate).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const total = price.plus(tax).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    return { price: price.toNumber(), tax: tax.toNumber(), total: total.toNumber() };
  }, [selectedProperty, selectedRegion]);

  const balanceDelta = world?.viewerDeltaBalance ?? user.wallets?.delta ?? 0;

  return (
    <div className={`sc2k-root ${onBack ? '' : 'sc2k-embedded'}`}>
      {/* Classic SC2K Top Menu & Status Bar */}
      <div className="sc2k-menubar">
        <div className="sc2k-bar-group">
          {onBack && (
            <button type="button" className="sc2k-btn" onClick={onBack}>
              <ArrowLeft className="w-3.5 h-3.5" /> Hub
            </button>
          )}
          <span style={{ fontWeight: 900, fontSize: 12, padding: '0 6px', color: '#1c2b4a' }}>
            {isAdmin ? 'Fennlandia 2000 — World Editor' : 'Fennlandia 2000 — Regional Map'}
          </span>
          <button
            type="button"
            className={`sc2k-btn ${focusedRegionId === 'all' ? 'active' : ''}`}
            onClick={() => focusRegion('all')}
          >
            All 4 Cities
          </button>
          {regions.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`sc2k-btn ${focusedRegionId === r.id ? 'active' : ''}`}
              onClick={() => focusRegion(r.id)}
            >
              <span className="sc2k-dot" style={{ background: r.color }} />
              {r.name}
            </button>
          ))}
        </div>

        <div className="sc2k-bar-group">
          {isAdmin && (
            <>
              <button
                type="button"
                className={`sc2k-btn ${showRegionsWindow ? 'active' : ''}`}
                onClick={() => setShowRegionsWindow((v) => !v)}
              >
                <Landmark className="w-3.5 h-3.5" /> 4 Regions &amp; Taxes
              </button>
              <button type="button" className="sc2k-btn" onClick={openBackupModal}>
                <Save className="w-3.5 h-3.5" /> Backups &amp; Restore
              </button>
              <button type="button" className="sc2k-btn" onClick={openMayorsAdminModal}>
                <Bot className="w-3.5 h-3.5" /> Mayors &amp; AI
              </button>
              <button type="button" className="sc2k-btn" onClick={() => setShowImportModal(true)}>
                <FolderOpen className="w-3.5 h-3.5" /> Import SC2K Assets
              </button>
            </>
          )}
          {!isAdmin && (
            <>
              <button
                type="button"
                className={`sc2k-btn ${studentDrawer === 'market' ? 'active' : ''}`}
                onClick={() => setStudentDrawer((d) => (d === 'market' ? 'none' : 'market'))}
              >
                <Store className="w-3.5 h-3.5" /> For Sale ({marketListings.length})
              </button>
              <button
                type="button"
                className={`sc2k-btn ${studentDrawer === 'mine' ? 'active' : ''}`}
                onClick={() => setStudentDrawer((d) => (d === 'mine' ? 'none' : 'mine'))}
              >
                <Briefcase className="w-3.5 h-3.5" /> My Properties ({myProperties.length})
              </button>
              <button
                type="button"
                className="sc2k-btn primary"
                onClick={() => openMayorChat()}
              >
                <MessageSquare className="w-3.5 h-3.5" /> Talk to Mayor
              </button>
            </>
          )}
          <button type="button" className="sc2k-btn" onClick={() => setRotation((r) => (((r + 3) % 4) as MapRotation))} title="Rotate CCW (Q)">
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button type="button" className="sc2k-btn" onClick={() => setRotation((r) => (((r + 1) % 4) as MapRotation))} title="Rotate CW (E)">
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button type="button" className="sc2k-btn" onClick={() => setZoom((z) => Math.max(0.4, Number((z * 0.85).toFixed(2))))} title="Zoom Out (-)">
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button type="button" className="sc2k-btn" onClick={() => setZoom((z) => Math.min(2.0, Number((z * 1.18).toFixed(2))))} title="Zoom In (+)">
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button type="button" className="sc2k-btn" onClick={() => focusRegion('all')} title="Center Map">
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={`sc2k-btn ${showMiniMap ? 'active' : ''}`} onClick={() => setShowMiniMap((v) => !v)} title="Toggle Mini-Map">
            <MapIcon className="w-3.5 h-3.5" />
          </button>
          <button type="button" className="sc2k-btn" onClick={() => refreshWorld().catch(() => {})} title="Refresh">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <div className="sc2k-readout">
            <Coins className="w-3 h-3 text-amber-300" />
            Δ{balanceDelta.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Full-Bleed Isometric City Viewport */}
      <div ref={wrapRef} className="sc2k-viewport">
        <canvas
          ref={canvasRef}
          className={`sc2k-canvas ${activeTool.kind === 'pan' ? 'pan-mode' : ''}`}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerLeave={() => {
            handleCanvasPointerUp();
            setHoverCoord(null);
          }}
          onWheel={handleCanvasWheel}
          onContextMenu={(e) => e.preventDefault()}
        />

        {/* Classic Floating Left SC2K 2-Column Tool Palette */}
        <div className="sc2k-win sc2k-toolbar-win">
          <div className="sc2k-titlebar">
            <span>Tools</span>
          </div>
          <div className="sc2k-tool-grid">
            <button
              type="button"
              className={`sc2k-tool-btn ${activeTool.kind === 'inspect' ? 'active' : ''}`}
              onClick={() => { setActiveTool({ kind: 'inspect' }); setOpenSubPalette(null); }}
              title="Query / Inspect (Esc)"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Query</span>
            </button>
            <button
              type="button"
              className={`sc2k-tool-btn ${activeTool.kind === 'pan' ? 'active' : ''}`}
              onClick={() => { setActiveTool({ kind: 'pan' }); setOpenSubPalette(null); }}
              title="Pan Map"
            >
              <Hand className="w-4 h-4" />
              <span>Pan</span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  className={`sc2k-tool-btn ${activeTool.kind === 'bulldoze' ? 'active' : ''}`}
                  onClick={() => { setActiveTool({ kind: 'bulldoze' }); setOpenSubPalette(null); }}
                  title="Bulldoze"
                >
                  <Eraser className="w-4 h-4 text-red-700" />
                  <span>Doze</span>
                </button>
                <button
                  type="button"
                  className={`sc2k-tool-btn ${openSubPalette === 'terrain' ? 'active' : ''}`}
                  onClick={() => setOpenSubPalette((c) => (c === 'terrain' ? null : 'terrain'))}
                  title="Terrain, Elevation & Roads"
                >
                  <Mountain className="w-4 h-4 text-emerald-800" />
                  <span>Land</span>
                </button>
                <button
                  type="button"
                  className={`sc2k-tool-btn ${openSubPalette === 'house' ? 'active' : ''}`}
                  onClick={() => setOpenSubPalette((c) => (c === 'house' ? null : 'house'))}
                  title="Houses"
                >
                  <Home className="w-4 h-4 text-green-700" />
                  <span>Houses</span>
                </button>
                <button
                  type="button"
                  className={`sc2k-tool-btn ${openSubPalette === 'apartment' ? 'active' : ''}`}
                  onClick={() => setOpenSubPalette((c) => (c === 'apartment' ? null : 'apartment'))}
                  title="Apartments"
                >
                  <Building2 className="w-4 h-4 text-blue-700" />
                  <span>Apts</span>
                </button>
                <button
                  type="button"
                  className={`sc2k-tool-btn ${openSubPalette === 'business' ? 'active' : ''}`}
                  onClick={() => setOpenSubPalette((c) => (c === 'business' ? null : 'business'))}
                  title="Businesses"
                >
                  <Store className="w-4 h-4 text-sky-700" />
                  <span>Shops</span>
                </button>
                <button
                  type="button"
                  className={`sc2k-tool-btn ${openSubPalette === 'factory' ? 'active' : ''}`}
                  onClick={() => setOpenSubPalette((c) => (c === 'factory' ? null : 'factory'))}
                  title="Factories & Industry"
                >
                  <Factory className="w-4 h-4 text-amber-700" />
                  <span>Factories</span>
                </button>
                <button
                  type="button"
                  className={`sc2k-tool-btn ${openSubPalette === 'civic' ? 'active' : ''}`}
                  style={{ gridColumn: '1 / -1' }}
                  onClick={() => setOpenSubPalette((c) => (c === 'civic' ? null : 'civic'))}
                  title="Civic & Utilities"
                >
                  <Landmark className="w-4 h-4 text-purple-800" />
                  <span>Civic</span>
                </button>
              </>
            )}

            <button
              type="button"
              className={`sc2k-tool-btn ${showRegions ? 'active' : ''}`}
              onClick={() => setShowRegions((v) => !v)}
              title="Toggle City Borders"
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Borders</span>
            </button>
            <button
              type="button"
              className={`sc2k-tool-btn ${showOwnership ? 'active' : ''}`}
              onClick={() => setShowOwnership((v) => !v)}
              title="Toggle Ownership Overlay"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Prices</span>
            </button>
          </div>
        </div>

        {/* Pop-out Sprite Sub-Palette (Admin) */}
        {isAdmin && openSubPalette && (
          <div className="sc2k-win sc2k-subpalette">
            <div className="sc2k-titlebar">
              <span>
                {openSubPalette === 'terrain' ? 'Terrain, Roads & Land' : CATEGORY_LABEL[openSubPalette]}
              </span>
              <button type="button" className="sc2k-win-close" onClick={() => setOpenSubPalette(null)}>
                ×
              </button>
            </div>

            {openSubPalette === 'terrain' ? (
              <div className="sc2k-win-body">
                <div className="sc2k-row-2">
                  <button
                    type="button"
                    className={`sc2k-btn ${activeTool.kind === 'raise' ? 'active' : ''}`}
                    onClick={() => setActiveTool({ kind: 'raise' })}
                  >
                    <ArrowUp className="w-3.5 h-3.5" /> Raise Land
                  </button>
                  <button
                    type="button"
                    className={`sc2k-btn ${activeTool.kind === 'lower' ? 'active' : ''}`}
                    onClick={() => setActiveTool({ kind: 'lower' })}
                  >
                    <ArrowDown className="w-3.5 h-3.5" /> Lower Land
                  </button>
                </div>
                <div className="sc2k-sprite-grid" style={{ padding: 0 }}>
                  {OPENSC2K_TERRAIN_TILES.map((t) => {
                    const isActive = activeTool.kind === 'terrain' && activeTool.terrainType === t.terrainType;
                    const thumb = getBuildingPreviewDataUrl(t.tileId, importedSprites);
                    return (
                      <button
                        key={t.tileId}
                        type="button"
                        className={`sc2k-sprite-card ${isActive ? 'active' : ''}`}
                        onClick={() => setActiveTool({ kind: 'terrain', terrainType: t.terrainType, tileId: t.tileId })}
                      >
                        {thumb ? (
                          <img src={thumb} alt={t.name} className="sc2k-sprite-thumb" />
                        ) : (
                          <span className="sc2k-dot" style={{ width: 16, height: 16, background: t.color }} />
                        )}
                        <strong>{t.name}</strong>
                        <span style={{ fontSize: 9, color: '#4b5563' }}>#{t.tileId}</span>
                      </button>
                    );
                  })}
                </div>
                <button type="button" className="sc2k-btn primary" disabled={busy} onClick={handleSeedStarter}>
                  <Sparkles className="w-3.5 h-3.5" /> Generate Starter City
                </button>
              </div>
            ) : (
              <div className="sc2k-win-body">
                <div className="sc2k-row-2">
                  <div>
                    <label className="sc2k-label">Price Override</label>
                    <input
                      className="sc2k-input"
                      type="number"
                      min={0}
                      placeholder="Default"
                      value={customPlopPrice}
                      onChange={(e) => setCustomPlopPrice(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="sc2k-label">Custom Name</label>
                    <input
                      className="sc2k-input"
                      type="text"
                      placeholder="Optional"
                      value={customPlopName}
                      onChange={(e) => setCustomPlopName(e.target.value)}
                    />
                  </div>
                </div>
                {openSubPalette !== 'civic' && (
                  <div style={{ fontSize: 10, lineHeight: 1.35, color: '#334155', background: '#e5e2da', border: '1px solid #a8a49c', padding: '4px 6px' }}>
                    Prices adjust by location (Capitol, shops, parks &amp; factories). Every 3rd home and every 2nd shop/factory lists for sale.
                  </div>
                )}
                <div className="sc2k-sprite-grid" style={{ padding: 0 }}>
                  {OPENSC2K_BUILDINGS.filter((b) => b.category === openSubPalette).map((b) => {
                    const isActive = activeTool.kind === 'building' && activeTool.def.tileId === b.tileId;
                    const thumb = getBuildingPreviewDataUrl(b.tileId, importedSprites);
                    const defPrice = defaultPriceForRegion(
                      regionMap.get((focusedRegionId !== 'all' ? focusedRegionId : editingRegionId) as 'region-1'),
                      b.category
                    );
                    return (
                      <button
                        key={b.tileId}
                        type="button"
                        className={`sc2k-sprite-card ${isActive ? 'active' : ''}`}
                        onClick={() => setActiveTool({ kind: 'building', def: b })}
                      >
                        {thumb && <img src={thumb} alt={b.name} className="sc2k-sprite-thumb" />}
                        <strong>{b.name}</strong>
                        <span style={{ fontSize: 9, color: '#4b5563' }}>
                          #{b.tileId} · {b.size}×{b.size} · {b.category === 'civic' ? 'Public' : `Δ${defPrice.toFixed(0)}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button type="button" className="sc2k-btn primary" disabled={busy} onClick={handleSeedStarter}>
                  <Sparkles className="w-3.5 h-3.5" /> Generate Starter City
                </button>
              </div>
            )}
          </div>
        )}

        {/* Classic Floating Top-Right Overview Mini-Map */}
        {showMiniMap && (
          <div className="sc2k-win sc2k-minimap-win">
            <div className="sc2k-titlebar">
              <span>Overview</span>
              <button type="button" className="sc2k-win-close" onClick={() => setShowMiniMap(false)}>
                ×
              </button>
            </div>
            <canvas ref={miniMapRef} className="sc2k-minimap-canvas" onClick={handleMiniMapClick} />
          </div>
        )}

        {/* Floating Query / Property Window */}
        {selectedProperty && (
          <div className="sc2k-win sc2k-query-win">
            <div className="sc2k-titlebar">
              <span>Query: {selectedProperty.custom_name}</span>
              <button type="button" className="sc2k-win-close" onClick={() => setSelectedPropertyId(null)}>
                ×
              </button>
            </div>
            <div className="sc2k-win-body">
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {(() => {
                  const thumb = getBuildingPreviewDataUrl(selectedProperty.opensc2k_tile_id, importedSprites);
                  return thumb ? (
                    <img
                      src={thumb}
                      alt={selectedProperty.custom_name}
                      style={{ width: 52, height: 52, imageRendering: 'pixelated', background: '#dedad2', border: '1px solid #646058' }}
                    />
                  ) : null;
                })()}
                <div style={{ fontSize: 11 }}>
                  <div style={{ fontWeight: 800, fontSize: 13 }}>{selectedProperty.custom_name}</div>
                  <div>{CATEGORY_LABEL[selectedProperty.category]} · {selectedProperty.footprint_size}×{selectedProperty.footprint_size} · #{selectedProperty.opensc2k_tile_id}</div>
                  <div>
                    City: <strong style={{ color: '#1c2b4a' }}>{selectedRegion?.name}</strong> ({selectedProperty.x}, {selectedProperty.y})
                  </div>
                </div>
              </div>

              {isAdmin ? (
                <div className="sc2k-inset" style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div>
                    <label className="sc2k-label">Building Name</label>
                    <input className="sc2k-input" value={propDraft.customName} onChange={(e) => setPropDraft((d) => ({ ...d, customName: e.target.value }))} />
                  </div>
                  <div className="sc2k-row-2">
                    <div>
                      <label className="sc2k-label">Price (Δ)</label>
                      <input className="sc2k-input" type="number" min={0} value={propDraft.purchasePriceDelta} onChange={(e) => setPropDraft((d) => ({ ...d, purchasePriceDelta: e.target.value }))} />
                    </div>
                    <div>
                      <label className="sc2k-label">Income / Cycle</label>
                      <input className="sc2k-input" type="number" min={0} value={propDraft.baseYieldDelta} onChange={(e) => setPropDraft((d) => ({ ...d, baseYieldDelta: e.target.value }))} />
                    </div>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700 }}>
                    <input type="checkbox" checked={propDraft.forSale} onChange={(e) => setPropDraft((d) => ({ ...d, forSale: e.target.checked }))} />
                    Available for Sale
                  </label>
                  <div>
                    <label className="sc2k-label">Owner Account # (blank = unowned)</label>
                    <input className="sc2k-input" placeholder="e.g. 100002" value={propDraft.ownerAccount} onChange={(e) => setPropDraft((d) => ({ ...d, ownerAccount: e.target.value }))} />
                  </div>
                  <div className="sc2k-row-2">
                    <button type="button" className="sc2k-btn primary" disabled={busy} onClick={handleUpdateProperty}>
                      Save
                    </button>
                    <button type="button" className="sc2k-btn danger" disabled={busy} onClick={handleDeleteProperty}>
                      <Trash2 className="w-3 h-3" /> Bulldoze
                    </button>
                  </div>
                  {selectedProperty.category !== 'civic' && selectedProperty.custom_price_locked === 1 && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                        padding: '4px 6px',
                        background: '#fef3c7',
                        border: '1px solid #d97706',
                        fontSize: 10,
                      }}
                    >
                      <span style={{ fontWeight: 700, color: '#92400e' }}>Custom Price Locked</span>
                      <button type="button" className="sc2k-btn" disabled={busy} onClick={handleUnlockDynamicPrice}>
                        Use Dynamic Price
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="sc2k-inset" style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {selectedRegion && (
                    <div className="sc2k-row-3" style={{ fontSize: 10, borderBottom: '1px solid #a8a49c', paddingBottom: 4 }}>
                      <div>Prop Tax: <strong>{Number(selectedRegion.property_tax_rate).toFixed(1)}%</strong></div>
                      <div>Sales Tax: <strong>{Number(selectedRegion.sales_tax_rate).toFixed(1)}%</strong></div>
                      <div>Income Tax: <strong>{Number(selectedRegion.income_tax_rate).toFixed(1)}%</strong></div>
                    </div>
                  )}
                  {selectedProperty.category !== 'civic' && selectedTaxBreakdown && (
                    <>
                      <div className="sc2k-stat"><span>Price</span><strong>Δ{selectedTaxBreakdown.price.toFixed(2)}</strong></div>
                      <div className="sc2k-stat"><span>City Sales Tax</span><strong>Δ{selectedTaxBreakdown.tax.toFixed(2)}</strong></div>
                      <div className="sc2k-stat" style={{ borderTop: '1px solid #a8a49c', paddingTop: 3 }}>
                        <span>Total Cost</span><strong>Δ{selectedTaxBreakdown.total.toFixed(2)}</strong>
                      </div>
                      <div className="sc2k-stat"><span>Income per Cycle</span><strong>Δ{Number(selectedProperty.base_yield_delta).toFixed(2)}</strong></div>
                      <div className="sc2k-stat">
                        <span>Owner</span>
                        <strong>
                          {selectedProperty.owner_account === user.accountNumber
                            ? 'You'
                            : selectedProperty.owner_account
                              ? `#${selectedProperty.owner_account}`
                              : 'Available'}
                        </strong>
                      </div>

                      {selectedProperty.owner_account === user.accountNumber ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                          <label className="sc2k-label">Asking Price (Δ)</label>
                          <input className="sc2k-input" type="number" min={1} value={listingPriceInput} onChange={(e) => setListingPriceInput(e.target.value)} />
                          {selectedProperty.for_sale === 1 ? (
                            <button type="button" className="sc2k-btn" disabled={busy} onClick={() => handleToggleListing(selectedProperty, false)}>
                              Remove Listing
                            </button>
                          ) : (
                            <button type="button" className="sc2k-btn primary" disabled={busy} onClick={() => handleToggleListing(selectedProperty, true)}>
                              List for Sale
                            </button>
                          )}
                        </div>
                      ) : selectedProperty.for_sale === 1 ? (
                        <button type="button" className="sc2k-btn primary" disabled={busy} onClick={() => handleBuyProperty(selectedProperty)}>
                          Buy Property (Δ{selectedTaxBreakdown.total.toFixed(2)})
                        </button>
                      ) : (
                        <div style={{ fontStyle: 'italic', color: '#4b5563' }}>Not currently for sale.</div>
                      )}
                    </>
                  )}
                </div>
              )}

              {selectedValuation && selectedProperty.category !== 'civic' && (
                <div className="sc2k-inset" style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 10 }}>
                  <div style={{ fontWeight: 800, fontSize: 11, color: '#1c2b4a', borderBottom: '1px solid #a8a49c', paddingBottom: 2 }}>
                    Location Value Breakdown
                  </div>
                  <div className="sc2k-stat">
                    <span>Base Value</span>
                    <strong>Δ{selectedValuation.basePriceDelta.toFixed(2)}</strong>
                  </div>
                  {selectedValuation.factors.length === 0 ? (
                    <div style={{ fontStyle: 'italic', color: '#4b5563' }}>No nearby location modifiers yet</div>
                  ) : (
                    selectedValuation.factors.map((f) => {
                      const isPositive = f.pct >= 0;
                      const color = isPositive ? '#15803d' : '#b91c1c';
                      const pctText = `${isPositive ? '+' : ''}${f.pct.toFixed(1)}%`;
                      const deltaText = `${f.deltaAmount >= 0 ? '+Δ' : '-Δ'}${Math.abs(f.deltaAmount).toFixed(2)}`;
                      return (
                        <div key={f.key} className="sc2k-stat" style={{ color }}>
                          <span>{f.label}</span>
                          <strong style={{ fontFamily: 'monospace' }}>
                            {pctText} ({deltaText})
                          </strong>
                        </div>
                      );
                    })
                  )}
                  <div className="sc2k-stat" style={{ borderTop: '1px solid #a8a49c', paddingTop: 2 }}>
                    <span>Location Estimate</span>
                    <strong style={{ fontFamily: 'monospace' }}>Δ{selectedValuation.finalPriceDelta.toFixed(2)}</strong>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Student Floating Market / My Properties Window */}
        {!isAdmin && studentDrawer !== 'none' && (
          <div className="sc2k-win sc2k-regions-win" style={{ width: 420 }}>
            <div className="sc2k-titlebar">
              <span>{studentDrawer === 'market' ? 'Properties For Sale' : 'My Properties'}</span>
              <button type="button" className="sc2k-win-close" onClick={() => setStudentDrawer('none')}>
                ×
              </button>
            </div>
            <div className="sc2k-win-body">
              {studentDrawer === 'market' ? (
                <>
                  <div className="sc2k-row-2">
                    <select className="sc2k-select" value={marketRegionFilter} onChange={(e) => setMarketRegionFilter(e.target.value)}>
                      <option value="all">All Cities</option>
                      {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                    <select className="sc2k-select" value={marketCatFilter} onChange={(e) => setMarketCatFilter(e.target.value)}>
                      <option value="all">All Types</option>
                      <option value="house">Houses</option>
                      <option value="apartment">Apartments</option>
                      <option value="business">Businesses</option>
                      <option value="factory">Factories</option>
                    </select>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 320, overflowY: 'auto' }}>
                    {marketListings.length === 0 ? (
                      <div className="sc2k-inset">No properties match these filters.</div>
                    ) : (
                      marketListings.map((p) => {
                        const reg = regionMap.get(p.region_id as 'region-1');
                        const def = getBuildingByTileId(p.opensc2k_tile_id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            className="sc2k-btn"
                            style={{ justifyContent: 'space-between', padding: '6px 8px' }}
                            onClick={() => focusProperty(p)}
                          >
                            <span>
                              <strong>{p.custom_name}</strong> · {reg?.name} ({CATEGORY_LABEL[p.category]} {def ? `${def.size}×${def.size}` : ''})
                            </span>
                            <span style={{ fontFamily: 'monospace' }}>Δ{Number(p.purchase_price_delta).toFixed(0)}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="sc2k-inset">
                    <div className="sc2k-stat"><span>Properties Owned</span><strong>{myProperties.length}</strong></div>
                    <div className="sc2k-stat">
                      <span>Estimated Total Value</span>
                      <strong>Δ{myProperties.reduce((acc, p) => acc + Number(p.purchase_price_delta), 0).toFixed(2)}</strong>
                    </div>
                  </div>
                  {myProperties.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="sc2k-btn"
                      style={{ justifyContent: 'space-between', padding: '6px 8px' }}
                      onClick={() => focusProperty(p)}
                    >
                      <span>{p.custom_name} · {regionMap.get(p.region_id as 'region-1')?.name}</span>
                      <span style={{ fontFamily: 'monospace' }}>Δ{Number(p.purchase_price_delta).toFixed(0)}</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>
        )}

        {/* Admin Floating 4 Regions & Taxes Governance Window */}
        {isAdmin && showRegionsWindow && (
          <div className="sc2k-win sc2k-regions-win">
            <div className="sc2k-titlebar">
              <span>Regional Budget, Governance &amp; Pricing (4 Cities)</span>
              <button type="button" className="sc2k-win-close" onClick={() => setShowRegionsWindow(false)}>
                ×
              </button>
            </div>
            <div className="sc2k-win-body">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                {regions.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={`sc2k-btn ${editingRegionId === r.id ? 'active' : ''}`}
                    onClick={() => setEditingRegionId(r.id)}
                  >
                    <span className="sc2k-dot" style={{ background: r.color }} />
                    {r.name}
                  </button>
                ))}
              </div>
              {editingRegion && (
                <div className="sc2k-inset" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="sc2k-stat">
                    <span>Region Treasury</span>
                    <strong style={{ fontFamily: 'monospace' }}>Δ{Number(editingRegion.treasury_delta).toFixed(2)}</strong>
                  </div>
                  <div className="sc2k-row-2">
                    <div>
                      <label className="sc2k-label">City Name</label>
                      <input className="sc2k-input" value={regionDraft.name} onChange={(e) => setRegionDraft((d) => ({ ...d, name: e.target.value }))} />
                    </div>
                    <div>
                      <label className="sc2k-label">Description</label>
                      <input className="sc2k-input" value={regionDraft.description} onChange={(e) => setRegionDraft((d) => ({ ...d, description: e.target.value }))} />
                    </div>
                  </div>
                  <div className="sc2k-row-3">
                    <div>
                      <label className="sc2k-label">Property Tax %</label>
                      <input className="sc2k-input" type="number" step="0.1" value={regionDraft.propertyTaxRate} onChange={(e) => setRegionDraft((d) => ({ ...d, propertyTaxRate: e.target.value }))} />
                    </div>
                    <div>
                      <label className="sc2k-label">Sales Tax %</label>
                      <input className="sc2k-input" type="number" step="0.1" value={regionDraft.salesTaxRate} onChange={(e) => setRegionDraft((d) => ({ ...d, salesTaxRate: e.target.value }))} />
                    </div>
                    <div>
                      <label className="sc2k-label">Income Tax %</label>
                      <input className="sc2k-input" type="number" step="0.1" value={regionDraft.incomeTaxRate} onChange={(e) => setRegionDraft((d) => ({ ...d, incomeTaxRate: e.target.value }))} />
                    </div>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 11 }}>Default Property Prices (Δ)</div>
                  <div className="sc2k-row-2">
                    <div>
                      <label className="sc2k-label">House Price</label>
                      <input className="sc2k-input" type="number" min={0} value={regionDraft.defaultHousePrice} onChange={(e) => setRegionDraft((d) => ({ ...d, defaultHousePrice: e.target.value }))} />
                    </div>
                    <div>
                      <label className="sc2k-label">Apartment Price</label>
                      <input className="sc2k-input" type="number" min={0} value={regionDraft.defaultApartmentPrice} onChange={(e) => setRegionDraft((d) => ({ ...d, defaultApartmentPrice: e.target.value }))} />
                    </div>
                    <div>
                      <label className="sc2k-label">Business Price</label>
                      <input className="sc2k-input" type="number" min={0} value={regionDraft.defaultBusinessPrice} onChange={(e) => setRegionDraft((d) => ({ ...d, defaultBusinessPrice: e.target.value }))} />
                    </div>
                    <div>
                      <label className="sc2k-label">Factory Price</label>
                      <input className="sc2k-input" type="number" min={0} value={regionDraft.defaultFactoryPrice} onChange={(e) => setRegionDraft((d) => ({ ...d, defaultFactoryPrice: e.target.value }))} />
                    </div>
                  </div>
                  <div className="sc2k-row-3" style={{ fontSize: 11 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <input type="checkbox" checked={regionDraft.greenTaxCredit} onChange={(e) => setRegionDraft((d) => ({ ...d, greenTaxCredit: e.target.checked }))} />
                      Green Credit
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <input type="checkbox" checked={regionDraft.industrialCap} onChange={(e) => setRegionDraft((d) => ({ ...d, industrialCap: e.target.checked }))} />
                      Industrial Cap
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <input type="checkbox" checked={regionDraft.buildingPermits} onChange={(e) => setRegionDraft((d) => ({ ...d, buildingPermits: e.target.checked }))} />
                      Permits
                    </label>
                  </div>
                  <div className="sc2k-bar-group">
                    <button type="button" className="sc2k-btn primary" disabled={busy} onClick={() => handleSaveRegion(false)}>
                      Save Region Settings
                    </button>
                    <button type="button" className="sc2k-btn" disabled={busy} onClick={() => handleSaveRegion(true)}>
                      Apply Prices to Unowned
                    </button>
                    <button type="button" className="sc2k-btn" disabled={busy} onClick={handleCollectCycle}>
                      Run Tax &amp; Income Cycle
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {notice && <div className={`sc2k-toast ${notice.kind}`}>{notice.text}</div>}
      </div>

      {/* Classic SC2K Bottom Status Bar */}
      <div className="sc2k-statusbar">
        <span>
          {loading ? 'Loading map...' : `${properties.length} buildings`}
          {hoverCoord ? ` · Tile (${hoverCoord.x}, ${hoverCoord.y})${hoverRegion ? ` [${hoverRegion.name}]` : ''}` : ''}
        </span>
        <span>
          Rotation {rotation * 90}° · Zoom {Math.round(zoom * 100)}% · Sprites: {importedPackName ?? 'Built-In SC2K Pixel Atlas'}
        </span>
        <span>WASD/Arrows: Pan · Q/E: Rotate · +/-: Zoom · Esc: Query</span>
      </div>

      {/* Admin Backups & Identical Restore Modal */}
      {showBackupModal && (
        <div className="sc2k-modal-backdrop">
          <div className="sc2k-win" style={{ position: 'relative', maxWidth: 560, width: '100%' }}>
            <div className="sc2k-titlebar">
              <span>World Map Backups &amp; Restore</span>
              <button type="button" className="sc2k-win-close" onClick={() => setShowBackupModal(false)}>
                ×
              </button>
            </div>
            <div className="sc2k-win-body">
              <div className="sc2k-inset" style={{ fontSize: 11, lineHeight: 1.4 }}>
                Save a full snapshot of the world map (regions, taxes, terrain, buildings, prices, ownership, and history).
                The server keeps your <strong>5 most recent backups</strong>. You can also download a backup file or upload one to revert the entire map identically.
              </div>
              <div className="sc2k-inset" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="sc2k-input"
                    placeholder="Backup label (optional)"
                    value={backupLabel}
                    onChange={(e) => setBackupLabel(e.target.value)}
                  />
                  <button type="button" className="sc2k-btn primary" disabled={busy} onClick={handleSaveServerBackup}>
                    <Save className="w-3.5 h-3.5" /> Save Backup
                  </button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="sc2k-btn"
                    onClick={() => apiDownloadCurrentWorldBackup().catch((e) => flash('err', e.message))}
                  >
                    <Download className="w-3.5 h-3.5" /> Download Current Map (.json)
                  </button>
                  <label className="sc2k-btn" style={{ cursor: 'pointer' }}>
                    Upload &amp; Replace Map (.json)
                    <input
                      type="file"
                      accept=".json,application/json"
                      onChange={handleUploadBackupFile}
                      disabled={busy}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>
              </div>
              <div className="sc2k-inset" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ fontWeight: 800, fontSize: 11 }}>Server Backups ({serverBackups.length} / 5 max)</div>
                {serverBackups.length === 0 ? (
                  <div style={{ fontSize: 11, color: '#4b5563' }}>No server backups saved yet.</div>
                ) : (
                  serverBackups.map((b) => (
                    <div
                      key={b.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        padding: '4px 6px',
                        border: '1px solid #a8a49c',
                        background: '#f5f3ee',
                        fontSize: 10,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700 }}>{b.label}</div>
                        <div style={{ color: '#4b5563' }}>
                          {new Date(b.created_at).toLocaleString()} · {b.property_count} buildings · {b.terrain_count} tiles
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          type="button"
                          className="sc2k-btn"
                          onClick={() => apiDownloadServerWorldBackup(b.id).catch((e) => flash('err', e.message))}
                        >
                          <Download className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          className="sc2k-btn danger"
                          disabled={busy}
                          onClick={() => handleRestoreServerBackup(b.id, b.label)}
                        >
                          Revert
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin Mayors & DeepSeek AI Config Modal */}
      {showMayorsAdminModal && (
        <div className="sc2k-modal-backdrop">
          <div className="sc2k-win" style={{ position: 'relative', maxWidth: 680, width: '100%' }}>
            <div className="sc2k-titlebar">
              <span>Regional Mayors &amp; DeepSeek AI Settings</span>
              <button type="button" className="sc2k-win-close" onClick={() => setShowMayorsAdminModal(false)}>
                ×
              </button>
            </div>
            <div className="sc2k-win-body">
              <div className="sc2k-inset" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700 }}>
                  <span>DeepSeek API Configuration (Admin Only)</span>
                  <span style={{ color: aiConfig.configured ? '#15803d' : '#b45309' }}>
                    {aiConfig.configured ? `Connected (${aiConfig.maskedKey})` : 'Built-in fallback active (no key set)'}
                  </span>
                </div>
                <div className="sc2k-row-2">
                  <div>
                    <label className="sc2k-label">DeepSeek API Key</label>
                    <input
                      className="sc2k-input"
                      type="password"
                      placeholder="sk-..."
                      value={apiKeyDraft}
                      onChange={(e) => setApiKeyDraft(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="sc2k-label">Model</label>
                    <input
                      className="sc2k-input"
                      value={aiModelDraft}
                      onChange={(e) => setAiModelDraft(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="sc2k-btn primary" disabled={busy} onClick={() => handleSaveAiConfig(false)}>
                    Save AI Key &amp; Model
                  </button>
                  {aiConfig.configured && (
                    <button type="button" className="sc2k-btn danger" disabled={busy} onClick={() => handleSaveAiConfig(true)}>
                      Clear Key
                    </button>
                  )}
                </div>
              </div>

              <div className="sc2k-inset" style={{ overflowX: 'auto' }}>
                <div style={{ fontWeight: 800, fontSize: 11, marginBottom: 4 }}>
                  Hidden Mayor Disposition (Never shown to students)
                </div>
                <table style={{ width: '100%', fontSize: 10, borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #a8a49c', textAlign: 'left' }}>
                      <th style={{ padding: 3 }}>City / Mayor</th>
                      <th style={{ padding: 3 }}>Acct #</th>
                      <th style={{ padding: 3 }}>AI</th>
                      <th style={{ padding: 3 }}>Corrupt.</th>
                      <th style={{ padding: 3 }}>Trust</th>
                      <th style={{ padding: 3 }}>Integrity</th>
                      <th style={{ padding: 3 }}>Greed</th>
                      <th style={{ padding: 3 }}>Mood</th>
                      <th style={{ padding: 3 }}>Pay/Flags</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminMayors.map((m) => (
                      <tr key={m.region_id} style={{ borderBottom: '1px solid #d4d0c8' }}>
                        <td style={{ padding: 3 }}>
                          <strong>{m.region_name}</strong><br />
                          <span style={{ color: '#4b5563' }}>{m.display_name}</span>
                        </td>
                        <td style={{ padding: 3, fontFamily: 'monospace' }}>{m.mayor_account}</td>
                        <td style={{ padding: 3 }}>
                          <input
                            type="checkbox"
                            checked={m.ai_enabled === 1}
                            onChange={(e) => handleToggleMayorAi(m.region_id, e.target.checked)}
                          />
                        </td>
                        <td style={{ padding: 3, fontFamily: 'monospace', fontWeight: 700 }}>{Math.round(m.corruptibility)}</td>
                        <td style={{ padding: 3, fontFamily: 'monospace' }}>{Math.round(m.trust)}</td>
                        <td style={{ padding: 3, fontFamily: 'monospace' }}>{Math.round(m.civic_integrity)}</td>
                        <td style={{ padding: 3, fontFamily: 'monospace' }}>{Math.round(m.greed)}</td>
                        <td style={{ padding: 3, fontFamily: 'monospace' }}>{Math.round(m.mood)}</td>
                        <td style={{ padding: 3, fontFamily: 'monospace' }}>{m.total_payments} / {m.flagged_payments}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Student Talk to Mayor Modal (No hidden disposition numbers shown!) */}
      {showMayorChatModal && (
        <div className="sc2k-modal-backdrop">
          <div className="sc2k-win" style={{ position: 'relative', maxWidth: 600, width: '100%' }}>
            <div className="sc2k-titlebar">
              <span>{mayorState ? `${mayorState.displayName} — ${mayorState.regionName}` : 'City Hall — Talk to Mayor'}</span>
              <button type="button" className="sc2k-win-close" onClick={() => setShowMayorChatModal(false)}>
                ×
              </button>
            </div>
            <div className="sc2k-win-body" style={{ maxHeight: '78vh', overflowY: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                {regions.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={`sc2k-btn ${mayorRegionId === r.id ? 'active' : ''}`}
                    onClick={() => {
                      setMayorRegionId(r.id);
                      setShowMayorPaymentPanel(false);
                      setMayorMeetingEnded(false);
                      loadMayorState(r.id);
                    }}
                  >
                    <span className="sc2k-dot" style={{ background: r.color }} />
                    {r.name}
                  </button>
                ))}
              </div>

              {mayorChatNotice && (
                <div
                  style={{
                    fontSize: 11,
                    padding: '5px 8px',
                    border: `1px solid ${mayorChatNotice.kind === 'ok' ? '#16a34a' : '#dc2626'}`,
                    background: mayorChatNotice.kind === 'ok' ? '#dcfce7' : '#fee2e2',
                    color: mayorChatNotice.kind === 'ok' ? '#166534' : '#991b1b',
                    fontWeight: 700,
                  }}
                >
                  {mayorChatNotice.text}
                </div>
              )}

              {!mayorState ? (
                <div className="sc2k-inset">Loading Mayor&apos;s office...</div>
              ) : (
                <>
                  <div className="sc2k-inset" style={{ fontSize: 11 }}>
                    <div style={{ fontWeight: 800 }}>
                      {mayorState.displayName} <span style={{ fontWeight: 400, color: '#4b5563' }}>· Account #{mayorState.mayorAccount}</span>
                    </div>
                    <div style={{ color: '#334155', marginTop: 2 }}>{mayorState.bio}</div>
                  </div>

                  {!mayorState.canTalk ? (
                    <div className="sc2k-inset" style={{ fontSize: 11, color: '#991b1b', background: '#fef2f2', borderColor: '#fca5a5' }}>
                      <strong>Homeowners Only:</strong> You must own a house in <strong>{mayorState.regionName}</strong> before you can talk to or pay the Mayor here.
                    </div>
                  ) : (
                    <>
                      {/* Conversation Transcript */}
                      <div
                        className="sc2k-inset"
                        style={{ maxHeight: 190, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, background: '#ffffff' }}
                      >
                        {mayorState.messages.length === 0 ? (
                          <div style={{ fontSize: 11, color: '#64748b', fontStyle: 'italic' }}>
                            Choose a topic below or write your own message to begin speaking with the Mayor.
                          </div>
                        ) : (
                          mayorState.messages.map((msg) => (
                            <div
                              key={msg.id}
                              style={{
                                alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                                maxWidth: '86%',
                                padding: '5px 8px',
                                borderRadius: 4,
                                fontSize: 11,
                                background: msg.sender === 'user' ? '#dbeafe' : '#f1f5f9',
                                border: `1px solid ${msg.sender === 'user' ? '#93c5fd' : '#cbd5e1'}`,
                              }}
                            >
                              <div style={{ fontSize: 9, fontWeight: 700, color: '#475569', marginBottom: 1 }}>
                                {msg.sender === 'user' ? 'You' : mayorState.displayName}
                              </div>
                              <div>{msg.message}</div>
                            </div>
                          ))
                        )}
                      </div>

                      {mayorMeetingEnded ? (
                        <div
                          className="sc2k-inset"
                          style={{
                            fontSize: 11,
                            color: '#991b1b',
                            background: '#fef2f2',
                            borderColor: '#fca5a5',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                          }}
                        >
                          <div style={{ fontWeight: 700 }}>
                            This meeting has ended. The Mayor asked you to leave City Hall.
                          </div>
                          <div>
                            <button
                              type="button"
                              className="sc2k-btn"
                              onClick={() => setShowMayorChatModal(false)}
                            >
                              Leave Office
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {/* Preset Prompts */}
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {mayorState.presets.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                className="sc2k-btn"
                                disabled={mayorChatBusy}
                                onClick={() => handleSendMayorPrompt({ presetId: p.id })}
                                style={{ fontSize: 10 }}
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>

                          {/* Custom Question Box (Summarized, Rewritten & Sanitized) */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (mayorPromptInput.trim()) handleSendMayorPrompt({ message: mayorPromptInput.trim() });
                              }}
                              style={{ display: 'flex', gap: 6 }}
                            >
                              <input
                                className="sc2k-input"
                                placeholder="Ask the Mayor your own question..."
                                value={mayorPromptInput}
                                onChange={(e) => setMayorPromptInput(e.target.value)}
                                disabled={mayorChatBusy}
                              />
                              <button type="submit" className="sc2k-btn primary" disabled={mayorChatBusy || !mayorPromptInput.trim()}>
                                Send
                              </button>
                            </form>
                            <div style={{ fontSize: 10, color: '#475569' }}>
                              Anything written here is summarized, rewritten with offensive language removed, and presented to the Mayor.
                            </div>
                          </div>

                          {/* Contextual Multi-Currency Payment Panel (Shown ONLY when triggered) */}
                          {showMayorPaymentPanel && (
                            <form onSubmit={handlePayMayor} className="sc2k-inset" style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                <div style={{ fontWeight: 800, fontSize: 11 }}>Send Payment to Mayor</div>
                                <button
                                  type="button"
                                  className="sc2k-btn"
                                  style={{ fontSize: 10, padding: '2px 6px' }}
                                  onClick={() => setShowMayorPaymentPanel(false)}
                                >
                                  Close
                                </button>
                              </div>
                              <div style={{ fontSize: 10, color: '#475569' }}>
                                Official payments are logged publicly. Private favors sent in currencies other than <strong>PRV</strong> leave a traceable bank record.
                              </div>
                              <div className="sc2k-row-3">
                                <div>
                                  <label className="sc2k-label">Currency</label>
                                  <select className="sc2k-select" value={mayorPayCurrency} onChange={(e) => setMayorPayCurrency(e.target.value)}>
                                    {mayorState.availableCurrencies.map((c) => (
                                      <option key={c.symbol} value={c.symbol}>
                                        {c.symbol} ({c.balance})
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="sc2k-label">Amount</label>
                                  <input
                                    className="sc2k-input"
                                    type="number"
                                    min="0.01"
                                    step="any"
                                    placeholder="Amount"
                                    value={mayorPayAmount}
                                    onChange={(e) => setMayorPayAmount(e.target.value)}
                                  />
                                </div>
                                <div>
                                  <label className="sc2k-label">Purpose</label>
                                  <select
                                    className="sc2k-select"
                                    value={mayorPayPurpose}
                                    onChange={(e) => setMayorPayPurpose(e.target.value as 'donation' | 'bribe' | 'fee')}
                                  >
                                    <option value="donation">Official Donation</option>
                                    <option value="fee">Civic Fee</option>
                                    <option value="bribe">Private Favor / Bribe</option>
                                  </select>
                                </div>
                              </div>
                              <button type="submit" className="sc2k-btn primary" disabled={mayorChatBusy}>
                                Send Payment
                              </button>
                            </form>
                          )}
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Import OpenSC2K / LARGE.DAT Modal */}
      {showImportModal && (
        <div className="sc2k-modal-backdrop">
          <div className="sc2k-win" style={{ position: 'relative', maxWidth: 460, width: '100%' }}>
            <div className="sc2k-titlebar">
              <span>Import OpenSC2K / SimCity 2000 Assets</span>
              <button type="button" className="sc2k-win-close" onClick={() => setShowImportModal(false)}>
                ×
              </button>
            </div>
            <div className="sc2k-win-body">
              <div className="sc2k-inset" style={{ fontSize: 11, lineHeight: 1.45 }}>
                <p style={{ margin: '0 0 6px' }}>
                  <strong>OpenSC2K</strong> does not redistribute copyrighted SimCity 2000 artwork. By default, this map uses our crisp built-in SC2K-style isometric pixel-art sprites.
                </p>
                <p style={{ margin: 0 }}>
                  Select a DOS <strong>SC2000.DAT</strong> archive (auto-extracts <code>MINE.PAL</code>, <code>CULT1.RAW</code>, <code>CULT2.RAW</code>, <code>LARGE.HED</code>, and all 470 sprites), Win95 <strong>LARGE.DAT</strong> (+ optional <strong>PAL_MSTR.BMP</strong>), or an OpenSC2K <strong>pack.json</strong> + PNG sprites. Decoded sprites are saved in your browser, and uploading <strong>SC2000.DAT</strong> also serves it locally to all students.
                </p>
              </div>
              <div className="sc2k-inset">
                <label className="sc2k-label">Select LARGE.DAT (+ PAL_MSTR.BMP) or OpenSC2K Pack Files</label>
                <input
                  type="file"
                  multiple
                  accept=".dat,.bmp,.json,.png"
                  onChange={handleImportFiles}
                  disabled={busy}
                />
              </div>
              <div className="sc2k-stat">
                <span>Currently loaded: <strong>{importedPackName ?? 'Built-In SC2K Pixel Atlas'}</strong></span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                <button type="button" className="sc2k-btn danger" onClick={handleClearImportedSprites}>
                  Reset to Built-In Sprites
                </button>
                <button type="button" className="sc2k-btn" onClick={() => setShowImportModal(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
