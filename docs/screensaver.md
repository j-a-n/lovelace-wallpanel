# Screensaver
WallPanel offers a screensaver that presents a media slideshow.
Images, videos and websites are supported as media content.

!!! tip
    By default, tapping the right or left edge shows the next or previous item and continues playback in that direction.
    You can also swipe left for the next item or right for the previous item.

## Screensaver buttons

Set `screensaver_buttons` in your dashboard's `wallpanel` YAML or in a WallPanel profile. The list replaces the two default edge buttons. When omitted, the invisible edge buttons each cover 15% of the screen width by default. Set `screensaver_buttons: []` to remove the buttons and keep swipe navigation and the usual background-tap behavior.

```yaml
wallpanel:
  stop_screensaver_on_mouse_move: false
  screensaver_buttons:
    - position: { left: 0, top: 0 }
      size: { width: '15%', height: '100%' }
      invisible: true
      aria_label: Previous photo
      tap_action:
        action: previous-item
        change_playback_direction: true

    - position: { right: 12px, bottom: 100px }
      size: { width: 56px, height: 56px }
      icon: mdi:chevron-right
      aria_label: Next photo
      style:
        background: 'rgba(0, 0, 0, 0.45)'
        border-radius: 50%
      tap_action:
        action: next-item

    - position: { left: '50%', bottom: 100px }
      size: { width: 128px, height: 64px }
      icon: mdi:lightbulb-outline
      label: Dim lights
      style:
        transform: 'translate(-50%, 0%)'
      tap_action:
        action: perform-action
        perform_action: light.turn_on
        target:
          entity_id: light.living_room
        data:
          brightness_pct: 25
```

| Option | Description |
| --- | --- |
| `position` | `top`, `right`, `bottom`, and `left` offsets from the screensaver edges. The default corner is top left. |
| `size` | `width` and `height`. Buttons size to their contents by default. Give an invisible button both dimensions to define its touch area. |
| `icon` | A Home Assistant icon such as `mdi:chevron-right`. |
| `label` | Visible button text. |
| `aria_label` | Accessible name for an icon-only or invisible button. Defaults to the label or the action name. |
| `style` | CSS properties for the button's appearance, such as `background`, `color`, `font-size`, and `border-radius`. |
| `invisible` | Hides the button's appearance and contents while keeping it active. Keyboard focus shows an outline. |
| `tap_action` | Required action to run on click, tap, Enter, or Space. |

Use numbers for pixels or CSS strings such as `'15%'`, `56px`, or `2rem` in `position` and `size`. Later buttons sit above earlier ones by default. Interactive cards and dialogs take precedence over buttons. The default edge buttons are hidden for interactive iframes. Custom buttons can cover specific parts of an iframe.

| `tap_action.action` | Behavior |
| --- | --- |
| `previous-item` / `next-item` | Show the previous or next media item. Add `change_playback_direction: true` to continue playback in that direction, as the default edge buttons do. |
| `next-folder` | With [`media_order: random_path`](media-sources.md#random-path-order), skip to the first item in the next folder in the shuffled order. The action has no effect when only one folder contains eligible media. |
| `toggle-pause` | Pause or resume the slideshow. |
| `toggle-video-sound` | Turn video sound on at the configured `volume_percent` or turn it off. |
| `stop-screensaver` | Return to the dashboard. |
| `perform-action` | Run a Home Assistant action using `perform_action` and optional `target` and `data` mappings. Use a Home Assistant script for multiple steps. |

When a manual change takes longer than `media_loading_indicator_delay` (250 ms by default), a spinner appears over the current item. Tap or swipe again in the same direction to cancel the pending load and skip that item. Go in the opposite direction to cancel and stay on the current item.

For mouse use, set `stop_screensaver_on_mouse_move: false` so you can move the pointer to a button without dismissing the screensaver.

For an invisible next-folder button across the bottom of the screen, add this button to your list:

```yaml
wallpanel:
  media_order: random_path
  screensaver_buttons:
    - position: { left: 0, bottom: 0 }
      size: { width: '100%', height: '10%' }
      invisible: true
      aria_label: Next folder
      tap_action:
        action: next-folder
```

### Toggle video sound

This button starts with the sound off. Tap it to set the current video's volume to 30%, then tap again to silence it. The icon switches between `mdi:volume-off` and `mdi:volume-medium`.

```yaml
wallpanel:
  video_volume: 0
  stop_screensaver_on_mouse_move: false
  screensaver_buttons:
    - position: { right: 16px, bottom: 16px }
      size: { width: 56px, height: 56px }
      icon: mdi:volume-off
      aria_label: Toggle video sound
      tap_action:
        action: toggle-video-sound
        volume_percent: 30
```

Set `volume_percent` to a number greater than 0 and up to 100. The selected volume carries over to subsequent videos in the same screensaver session. Each new session starts at `video_volume` on a scale from 0 to 1. For example, with `video_volume: 0.3`, the first tap turns the sound off.

To keep the default navigation areas, include both edge buttons from the [migration example](#migrate-the-legacy-touch-zones) in the same list.

### Migrate the legacy touch zones

`touch_zone_size_previous_image` and `touch_zone_size_next_image` are deprecated. WallPanel still uses their widths when `screensaver_buttons` is omitted. Explicit use logs a deprecation warning once per page load.

For example, replace these settings:

```yaml
wallpanel:
  touch_zone_size_previous_image: 15
  touch_zone_size_next_image: 15
```

with these buttons:

```yaml
wallpanel:
  screensaver_buttons:
    - position: { left: 0, top: 0 }
      size: { width: '15%', height: '100%' }
      invisible: true
      tap_action:
        action: previous-item
        change_playback_direction: true

    - position: { right: 0, top: 0 }
      size: { width: '15%', height: '100%' }
      invisible: true
      tap_action:
        action: next-item
        change_playback_direction: true
```

Copy each old width as a percentage, for example `20` becomes `'20%'`. Keep `change_playback_direction: true` so playback continues in the direction of the last tap. If a zone was set to `0`, omit its button. Use `screensaver_buttons: []` if both zones were disabled.

## Screensaver entity
You can create an input_boolean helper in HA and set `screensaver_entity` to this entity id.
When the screensaver starts this input_boolean will be set to `on` and to `off` when the screensaver stops.
It is also possible to start and stop the screensaver by changing this input_boolean.

You can use the screensaver entity in an automation to switch the screensaver on and off.
For example, if you want to turn off the screensaver when a motion sensor detects movement, you can do this:

1. Create an Switch Helper (input_boolean) in HA, name it `kitchen_wallpanel_screensaver` for example.
2. Set the `screensaver_entity` in the wallpanel configuration:
```yaml
wallpanel:
  screensaver_entity: input_boolean.kitchen_wallpanel_screensaver
```
3. Create an automation in HA that turns off the entity `input_boolean.kitchen_wallpanel_screensaver` to disable the screensaver:
```yaml
...
- action: input_boolean.turn_off
  target:
    entity_id: input_boolean.kitchen_wallpanel_screensaver
```

!!! Tip
    If you have several wallpanels, you should use a separate Switch Helper (input_boolean) for each wallpanel.
    You can use [Configuration placeholders](configuration.md#dynamic-configuration-using-placeholders) or [Profiles](configuration.md#profiles) for this.

## Tracking the current displayed media in an entity
You can create an input_text helper in HA and set the configuration option `image_url_entity` to this entity id.
Make sure that the maximum length is not too short so that the image URL fits in (note that the default maximum length for input_text helpers created from the HA web interface is 100 characters, but you can create your own input_text in `configuration.yaml` of maximum length 255). In case the image path is too long for the helper, you will get a warning in HA logs (sounding like `Invalid value: ... (length range 0 - 100)`) and the entity will not get updated.
When the screensaver changes the active image, the URL of the new image is stored in this entity.
