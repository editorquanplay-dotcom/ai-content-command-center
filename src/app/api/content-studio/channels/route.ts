
import { NextResponse } from 'next/server';
import { fetchContentChannels } from '@/lib/content-sheet-sync';
import { channelSettingsToContentChannels, getChannelSettingsFromSheet } from '@/lib/channel-settings';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  try {
    try {
      const settings = await getChannelSettingsFromSheet();
      const channels = channelSettingsToContentChannels(settings.items);
      if (channels.length > 0) {
        return NextResponse.json({
          ok: true,
          channels,
          source: `channel_settings:${settings.source}`,
          total: channels.length,
          missing: channels.filter((item) => item.needs_update).length,
        });
      }
    } catch (settingsError) {
      // Nếu file quản lý chưa public hoặc chưa cấu hình, tiếp tục fallback qua Apps Script Content WebApp.
      console.warn('[content-studio/channels] channel settings fallback:', settingsError);
    }

    const result = await fetchContentChannels();
    return NextResponse.json({
      ok: true,
      channels: result.channels,
      source: result.source,
      total: result.channels.length,
      missing: result.channels.filter((item) => item.needs_update).length,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        channels: [],
        error: error instanceof Error ? error.message : 'Cannot load channels',
      },
      { status: 500 }
    );
  }
}
