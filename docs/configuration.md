# Configuration
You can set the following configuration parameters for every individual Home Assistant Dashboard:

| Config                           | Description                                                                                            | Default   |
| ---------------------------------| ------------------------------------------------------------------------------------------------------ | --------- |
| enabled                          | Enable WallPanel? <br>*You will need to set this to **true** to activate the wall panel for the dashboard.* | false   |
| enabled_on_views                 | Enable WallPanel on the named views (path) only. See [Enable WallPanel on specific Views](configuration.md#enable-wallpanel-on-specific-views) for details. | []   |
| debug                            | Enable debug mode?                                                                                     | false     |
| wait_for_browser_mod_time        | How long to wait for browser_mod to be available (in seconds)? This config attribute can only be set in the main configuration and not in profiles, user-specific or device-specific. | 0.25      |
| log_level_console                | Log level to use for logging to the browser console (error / warning / info / debug).                  | info      |
| log_level_system                 | Log level to use for logging to the HA system log (error / warning / info / debug).                    | warning   |
| system_target_log_level          | Always use this log level when logging to the HA system log (error / warning / info / debug).          |           |
| alert_errors                     | Display error messages in an alert box.                                                                | true      |
| hide_toolbar                     | Hide the upper panel toolbar? Please see [FAQ](faq.md#dashboard-cannot-be-edited) how to edit your dashboard when toolbar is hidden. | false     |
| hide_toolbar_on_subviews         | Hide the toolbar in subviews too?                                                                      | false     |
| keep_toolbar_space               | If the toolbar is hidden, should the space where the toolbar is normally located remain empty?         | false     |
| hide_toolbar_action_icons        | Hide action items in the toolbar?                                                                      | false     |
| hide_sidebar                     | Hide the navigation sidebar?                                                                           | false     |
| fullscreen                       | Set browser window to fullscreen? <br>*Due to browser restrictions you will need to interact with the screen once to activate fullscreen mode after loading the dashboard page.* | false   |
| keep_fullscreen                  | Keep fullscreen active if the wallpanel is deactivated, for instance when disabled in a view.          | true      |
| z_index                          | Wallpanels base CSS z-index.                                                                           | 1000      |
| idle_time                        | Time in seconds after which the screensaver will start (0 = screensaver disabled).                     | 15        |
| fade_in_time                     | Screensaver fade-in time in seconds.                                                                   | 3.0       |
| fade_out_time_motion_detected    | Screensaver fade-out time in seconds when the screensaver is stopped because motion is detected.       | 1.0       |
| fade_out_time_screensaver_entity | Screensaver fade-out time in seconds when the screensaver is turned off by the screensaver entity.      | 3.0       |
| fade_out_time_browser_mod_popup  | Screensaver fade-out time in seconds when the screensaver is stopped because of an browser mod popup.  | 1.0       |
| fade_out_time_interaction        | Screensaver fade-out time in seconds when the screensaver is stopped because of user input.            | 0.3       |
| crossfade_time                   | Crossfade duration in seconds for screensaver images.                                                  | 3.0       |
| media_loading_indicator_delay    | Delay in milliseconds before showing a loading indicator during manual navigation. Use `0` to show it immediately. | 250 |
| release_inactive_media           | Unload faded-out media to free memory. Set to `false` to try retaining media until buffer reuse if crossfades stutter on a TV browser. Videos and camera playback still stop after fading out; media is always released when the screensaver stops or disconnects. Retaining media can use more memory. | true |
| display_time                     | Duration in seconds after which the next screensaver image will be shown.                              | 15.0      |
| keep_screen_on_time              | Time in seconds for how long to prevent screen to dimm or lock (0 = disabled).                         | 0         |
| black_screen_after_time          | Time in seconds after which the screensaver will show just a black screen (0 = disabled).              | 0         |
| control_reactivation_time        | Time in seconds for which interaction with the dashboard is disabled after the screensaver is stopped. | 1.0       |
| close_more_info_dialog_time      | Automatically close more-info dialogs after the specified number of seconds (0 = disabled).            | 0         |
| stop_screensaver_on_mouse_move   | Stop screensaver on mouse movement?                                                                    | true      |
| stop_screensaver_on_mouse_click  | Stop screensaver on mouse click / display touch?                                                       | true      |
| stop_screensaver_on_location_change | Stop screensaver on navigation (location-changed events)?                                           | true      |
| stop_screensaver_on_key_down     | Stop screensaver on key press?                                                                         | true      |
| disable_screensaver_on_browser_mod_popup     | Disable screensaver if a browser mod popup is active?                                      | false     |
| disable_screensaver_on_browser_mod_popup_func| Javascript function to determine whether to disable screensaver based on active browser mod popup (see [Browser Mod Popups](browser-mod.md#browser-mod-popups)) |    |
| disable_screensaver_when_assist_active | Disable screensaver if assist dialog is active?                                                  | true      |
| screensaver_start_navigation_path | Path to navigate to (e.g., /lovelace/default_view) when screensaver is started. Use a complete path to avoid redirects which will stop the screensaver. |           |
| screensaver_stop_close_browser_mod_popup | Close the active browser mod popup when screensaver is stopped?                                | false     |
| screensaver_entity               | An entity of type 'input_boolean' to reflect and change the screensaver state (on = started, off = stopped). If browser_mod is installed, `${browser_id}` will be replaced with Browser ID (see [Browser Mod](browser-mod.md#placeholder-browser_id)). |        |
| disable_context_menu             | Disable context menu while screensaver is running?                                                     | false     |
| show_images                      | Show images if screensaver is active?                                                                  | true      |
| image_url                        | Fetch screensaver media files from this URL. See [Media Sources](media-sources.md) for details.        | See [Media Sources](media-sources.md) |
| playlist                         | Ordered list of media sources to sequence through. See [Playlists](media-sources.md#playlists) for details. | []        |
| media_type                       | Media type for ordinary HTTP URLs: `auto`, `image` or `video`. An explicit type disables image/video fallback. Other media sources use their own type information. | auto |
| force_load_media_with_fetch      | Enforce media loading through `fetch()` instead of setting the elements `src` attribute.               | false     |
| image_url_entity                 | An entity of type 'input_text' in which the URL of the current screen saver image is stored. If browser_mod is installed, `${browser_id}` will be replaced with Browser ID (see [Browser Mod](browser-mod.md#placeholder-browser_id)). |        |
| media_entity_load_unchanged      | Should a new image be fetched from the entity after the display time has expired, even if the entity's state remains unchanged? | true      |
| iframe_load_unchanged            | Should an iframe be reloaded once its display time has expired, even if its URL remains the same?      | false     |
| iframe_interaction               | Allow interaction with the iframe content?                                                             | false     |
| immich_api_keys                  | API keys that are used for authentication at the [immich API](media-sources.md#immich-api)             | []        |
| immich_api_request_timeout       | Timeout in seconds for immich API requests.                                                            | 15        |
| immich_shared_albums             | Display media from shared Immich albums.                                                               | true      |
| immich_album_names               | Display media only from the specified Immich albums.                                                   | []        |
| immich_tag_names                 | Display media only with the specified tags.                                                            | []        |
| immich_exclude_tag_names         | Exclude media with the specified tags.                                                                 | []        |
| immich_persons                   | Display media only featuring the specified people.                                                     | []        |
| immich_memories                  | Display only today’s memories.                                                                         | false     |
| immich_favorites                 | Display only media marked as favorite.                                                                 | false     |
| immich_taken_after               | Display only media taken after the specified ISO 8601 date/time (e.g. `2013-10-01T00:00:00.000Z`). Invalid date values cause an error when loading media. |           |
| immich_taken_before              | Display only media taken before the specified ISO 8601 date/time (e.g. `2025-12-31T23:59:59.999Z`). Invalid date values cause an error when loading media. |           |
| immich_resolution                | The resolution to use for loading media from immich (possible values are: `preview` / `original`).     | preview   |
| photoprism_access_tokens         | App passwords or access tokens that are used for authentication at the [PhotoPrism API](media-sources.md#photoprism-api) | []        |
| photoprism_api_request_timeout   | Timeout in seconds for PhotoPrism API requests.                                                        | 15        |
| photoprism_album_names           | Display media only from the specified PhotoPrism albums.                                               | []        |
| photoprism_label_names           | Display media only with the specified PhotoPrism labels.                                               | []        |
| photoprism_favorites             | Display only media marked as favorite.                                                                 | false     |
| photoprism_query                 | PhotoPrism search query or list of queries, supports date placeholders. See [On this day](media-sources.md#on-this-day) for details. |           |
| photoprism_query_min_results     | Minimum number of pictures a query of the `photoprism_query` list must return. See [On this day](media-sources.md#on-this-day) for details. | 1         |
| photoprism_album_mode            | `all` to show media from all albums, `random_single` to show media from a single random album per media list update. See [Random album](media-sources.md#random-album). | all       |
| photoprism_reference_date        | Date used for the date placeholders of `photoprism_query` instead of the current date (`YYYY-MM-DD` or `MM-DD`). See [On this day](media-sources.md#on-this-day). |           |
| photoprism_status_entity         | An entity of type 'input_text' that receives a short status text after every PhotoPrism media list update. See [PhotoPrism status](media-sources.md#photoprism-status). |           |
| photoprism_resolution            | The resolution to use for loading media from PhotoPrism (`preview` / `original` / thumbnail size name like `fit_2560`). | preview   |
| exclude_filenames                | List of regular expressions for excluding files and directories from media sources. See [Media Sources](media-sources.md#exclude-files) for details. | []        |
| exclude_media_types              | List of media types to exlcude media sources. See [Media Sources](media-sources.md#exclude-files) for details. | []        |
| exclude_media_orientation        | Media orientation to exlcude. See [Media Sources](media-sources.md#exclude-files) for details.         |            |
| image_fit_landscape              | How to adjust a media item in landscape mode to fit the available space (cover or contain).            | cover      |
| image_fit_portrait               | How to adjust a media item in portrait mode to fit the available space (cover or contain).             | contain    |
| media_horizontal_align           | Determines how media items are aligned horizontally on the screen (left, center, or right).            | center     |
| media_vertical_align             | Determines how media items are aligned vertically on the screen (top, middle, or bottom).              | middle     |
| calculate_media_size             | Calculate media container sizes.                                                                       | true       |
| image_background                 | Possible values are `color` and `image`. When set to `image`, a snapshot from the current media item is used as the background, covering the entire screen. To customize its appearance, apply styles using the `wallpanel-screensaver-image-background` class. | color |
| media_list_update_interval       | When using a local media source, the media list is updated at this interval.                           | 3600       |
| media_list_max_size              | The maximum number of media items to fetch from the media source.                                      | 500        |
| media_order                      | The order in which the images are displayed (possible values are: sorted / random / random_but_synced / random_path). With `random_but_synced` every device shows the same pseudo-random image at the same time. With `random_path`, WallPanel randomly selects a media-source folder and displays its media sequentially before selecting another folder. See [Media Sources](media-sources.md#random-path-order). | random     |
| image_animation_ken_burns        | Apply a Ken Burns effect (panning and zooming) to the images?                                          | false      |
| image_animation_ken_burns_zoom   | Zoom level for the Ken Burns effect.                                                                   | 1.3        |
| image_animation_ken_burns_delay  | Start Ken Burns effect with a delay (in seconds).                                                      | 0          |
| image_animation_ken_burns_duration | Specifies the duration of the Ken Burns effect in seconds. If set to 0, the `display_time` value is used instead. | 0          |
| video_loop                       | Loop video until `display_time` is reached? Otherwise, immediately switch to the next media at the end of the video playback.  | false     |
| video_volume                     | Initial video volume (0 = 0%, 1 = 100%). Use a [video sound button](screensaver.md#toggle-video-sound) to change it during the screensaver session. | 0.0 |
| video_play_to_end                     | Play every Video until its end, no matter how long they are.                                                          | false        |
| show_image_info                  | Show image info (EXIF / API) on top of image? Only available for local jpeg images containing EXIF data and images from the new Unsplash API. The config name was `show_exif_info` before version 4.7. | false      |
| show_progress_bar                | Show animated progress bar towards next image being displayed?                                         | false      |
| fetch_address_data               | Fetch address data for EXIF GPS coordinates from nominatim.openstreetmap.org?                          | false      |
| image_info_template              | Format of image info display (HTML). ${EXIF-tag-name} will be replaced with the corresponding EXIF tag value. The config name was `exif_info_template` before version 4.7. | ${DateTimeOriginal} |
| screensaver_buttons              | List of [screensaver buttons](screensaver.md#screensaver-buttons). An empty list disables all buttons. | Uses the default touch zones |
| touch_zone_size_next_image       | Deprecated. Right edge button width as a percentage of the screen width (0 = disabled). See [migration to screensaver buttons](screensaver.md#migrate-the-legacy-touch-zones). | 15 |
| touch_zone_size_previous_image   | Deprecated. Left edge button width as a percentage of the screen width (0 = disabled). See [migration to screensaver buttons](screensaver.md#migrate-the-legacy-touch-zones). | 15 |
| info_animation_duration_x        | Animation duration in seconds for the movement of the info box in x-direction (0 = no animation).      | 0          |
| info_animation_duration_y        | Animation duration in seconds for the movement of the info box in y-direction (0 = no animation).      | 0          |
| info_animation_timing_function_x | The CSS timing-function to use for the animation of the info box movement in x-direction.              | ease       |
| info_animation_timing_function_y | The CSS timing-function to use for the animation of the info box movement in y-direction.              | ease       |
| info_move_pattern                | Movement pattern of the info box at a specified interval (possible values are: random / corners).      | random     |
| info_move_interval               | Interval of movement of the info box in seconds (0 = no movement).                                     | 0          |
| info_move_fade_duration          | Duration of the fade-in and fade-out animation of the info box in case of movement (0 = no animation). | 2.0        |
| theme                            | Specifies the Home Assistant theme to apply to the info box. Defaults to the theme defined in the user profile. |            |
| style                            | Additional CSS styles for WallPanel elements.                                                          | {}         |
| badges                           | Badges to display in info box. Set to [] to show no badges at all. See [Badges](info-box.md#badges) for details.  | []         |
| cards                            | Cards to display in info box. Set to [] to show no cards at all. See [Cards](info-box.md#cards) for details.      | []         |
| views                            | Dashboard views to display in info box. Set to [] to show no views at all. See [Views](info-box.md#views) for details. | []         |
| content_interaction              | Allow interaction with the elements displayed in the info box?                                         | false      |
| profiles                         | See [Configuration profiles](#profiles) for details.                                                   | {}         |
| profile                          | Configuration profile to activate. If browser_mod is installed, `${browser_id}` will be replaced with Browser ID (see [Browser Mod](browser-mod.md#placeholder-browser_id)). |            |
| profile_entity                   | An entity of type 'input_text' used for dynamic activation of profiles. If browser_mod is installed, `${browser_id}` will be replaced with Browser ID (see [Browser Mod](browser-mod.md#placeholder-browser_id)). |            |
| command_entity                   | An entity of type 'input_text' used to send commands like `next` or `previous` to WallPanel. See [Commands from Home Assistant](configuration.md#commands-from-home-assistant). |            |
| config_entity                    | An entity whose `wallpanel` attribute (a dictionary of configuration options) is applied on top of the configuration. See [Configuration from an entity attribute](configuration.md#configuration-from-an-entity-attribute). |            |
| camera_motion_detection_enabled          | Activate camera based motion detection? Screensaver is stopped when movement is detected See [Camera motion detection](camera-motion-detection.md) for details. | false      |
| camera_motion_detection_stop_screensaver | Stop screensaver when motion is detected?                                                      | true       |
| camera_motion_detection_set_entity       | An entity of type 'input_boolean' to update with the motion detection state (on = motion detected, off = no motion detected). | | 
| camera_motion_detection_facing_mode      | Which camera to use (user / environment / left / right).                                       | user       |
| camera_motion_detection_threshold        | If this many percent of the pixels change between two images, this is counted as movement.     | 5          |
| camera_motion_detection_motion_start_delay | The time interval, in seconds, during which motion must be detected before the "motion detected" status is set. | 0.0     |
| camera_motion_detection_motion_stop_delay | The time in seconds to wait after motion stops before resetting the status to "no motion detected". | 2.0     |
| camera_motion_detection_capture_width    | Width of the images captured by the camera in pixels.                                          | 64         |
| camera_motion_detection_capture_height   | Height of the images captured by the camera in pixels.                                         | 48         |
| camera_motion_detection_capture_interval | Interval in seconds at which images are captured by the camera.                                | 0.3        |
| camera_motion_detection_capture_visible  | Should the captured images be displayed on the user interface for debugging?                   | false      |

## Home Assistant Dashboard configuration
You can add the configuration to your Home Assistant Dashboard configuration yaml (raw config).

* Click Overview in your sidebar.
* Click the three dots menu (top-right) and click on Edit Dashboard.
* Click the three dots menu again and click on Raw configuration editor.
* Add the `wallpanel` configuration above anything else.

**Short example**:
```yaml
wallpanel:
  enabled: true
  hide_toolbar: true
  hide_sidebar: true
  fullscreen: true
```

**Extended example**:
```yaml
wallpanel:
  enabled: true
  enabled_on_views:
    - default_view
  debug: false
  hide_toolbar: true
  hide_sidebar: true
  fullscreen: true
  idle_time: 10
  keep_screen_on_time: 86400
  black_screen_after_time: 7200
  control_reactivation_time: 1.0
  screensaver_start_navigation_path: /lovelace/default_view
  image_url: 'http://picsum.photos/${width}/${height}?random=${timestamp}'
  image_fit_landscape: cover
  media_list_update_interval: 3600
  media_order: 'sorted'
  exclude_filenames: []
  show_image_info: false
  fetch_address_data: true
  image_info_template: '${address.town|address.city!prefix=!suffix= // }${DateTimeOriginal!options=year:numeric,month:long}'
  screensaver_entity: input_boolean.wallpanel_screensaver
  info_animation_duration_x: 30
  info_animation_duration_y: 11
  info_animation_timing_function_x: 'ease-in-out'
  info_animation_timing_function_y: 'ease-in-out'
  info_move_pattern: random
  info_move_interval: 0
  info_move_fade_duration: 2.0
  content_interaction: true
  style:
    wallpanel-screensaver-info-box:
      font-size: 8vh
      font-weight: 600
      color: '#eeeeee'
      text-shadow: '-2px -2px 0 #03a9f4, 2px -2px 0 #03a9f4, -2px 2px 0 #03a9f4, 2px 2px 0 #03a9f4'
```

## URL query parameters
It is also possible to pass configuration parameters in the query string.
These parameters (**wp_<parameter\>**) will override the corresponding properties in the yaml configuration.
Use JSON syntax for the values.

**Example**:
`http://hass:8123/lovelace/default_view?wp_hide_sidebar=false`

!!! info
    Please note that the URL parameters may be lost when navigating in the Home Assistant interface.
    Therefore, this option should not normally be used.

## Dynamic configuration using placeholders
The WallPanel configuration can be changed dynamically by using input_text or input_select helpers.
Placeholders can be used in the yaml configuration, which are replaced by the state value of the corresponding entity.
These placeholders have the form `${entity:<entity-id>}`, where `<entity-id>` must be replaced by the ID of an existing HA entity.
Whenever the state of such an entity changes, the configuration is updated immediately.

For the example, an input_select helper named `wallpanel_image_url` must be created in HA.
The enity ID of the helper will be `input_select.wallpanel_image_url` by default.
A placeholder can now be inserted in the yaml configuration:
```yaml
wallpanel:
  image_url: '${entity:input_select.wallpanel_image_url}'
```
Whenever the state of the entity is changed manually or by automation, the configuration is updated accordingly.

It is also possible to dynamically change only a part of the configuration value:
```yaml
wallpanel:
  image_url: 'https://api.unsplash.com/photos/random?client_id=YOUR_ACCESS_KEY&query=${entity:input_text.wallpanel_unsplash_query}'
```

Placeholders also work in nested configuration, including view definitions:
```yaml
wallpanel:
  views:
    - title: '${entity:input_select.wallpanel_screensaver_view}'
```

If Browser Mod is available, you can also use the `${browser_id}` placeholder:
```yaml
wallpanel:
  screensaver_entity: input_boolean.${browser_id}_wallpanel_screensaver
```
See [Browser Mod - Placeholder ${browser_id}](browser-mod.md#placeholder-browser_id) for details.


## Profiles
With profiles you can easily switch between different configurations.
Each profile is defined under the `profiles` attribute, while settings outside of a profile serve as the default configuration.

**Example**

```yaml
wallpanel:
  enabled: true
  idle_time: 60
  style:
    wallpanel-screensaver-overlay:
      background: '#00000000'
  profiles:
    night:
      idle_time: 5
      style:
        wallpanel-screensaver-overlay:
          background: '#000000bb'
    black:
      black_screen_after_time: 1
    user.jane:
      enabled: false
    device.e9a2c86e_5526f1ee:
      idle_time: 25
      screensaver_entity: input_boolean.kitchen_wallpanel_screensaver
```

In this example, there are four additional profiles: `night`, `black`, `user.jane` and `device.e9a2c86e_5526f1ee`.
When a profile is activated, its settings override the default configuration.

### Activating a Profile
There are several ways to activate a profile:

**1. Automatic Activation for User Profiles**

A user profile is automatically applied if it matches the logged-in user.

* The name of a user profile must begin with `user.`, followed by a user ID or display name (usernames are not supported).
* The display name of the logged-in user is converted to lowercase, and spaces are replaced with underscores (`_`). For example, `Jane Doe` would be converted to `jane_doe`.

!!! tip
    The ID of a user can be found when you click on a user entry in Settings => Persons => [Users](https://my.home-assistant.io/redirect/users/)

**2. Automatic Activation for Device Profiles**

A device profile is activated if it matches the Browser Mod Browser ID.

* The profile name must begin with `device.`, followed by the Browser ID configured in Browser Mod.
* Any hyphens (`-`) in the Browser ID are replaced with underscores (`_`).

For more details, refer to [Integration with Browser Mod](browser-mod.md).

**3. Dynamic Activation via an Input Helper**

Profiles can be dynamically switched using an `input_text` or `input_select` helper.

* In the example, an `input_text` helper named `wallpanel_profile` must be created in Home Assistant.
* The profile can then be changed by updating `input_text.wallpanel_profile` manually or through automation (e.g., based on time).
* Setting it to a valid profile name applies that profile immediately. Any value that does not match a defined profile will revert to the default settings.


```yaml
wallpanel:
  profile_entity: input_text.wallpanel_profile
```

**4. Manual Activation via Configuration**

You can specify a profile directly in the wallpanel configuration, although this method is rarely needed.

```yaml
wallpanel:
  profile: night
```

**5. Activation via Query String Parameter**

A profile can be selected using a URL parameter:
`http://hass:8123/lovelace/default_view?wp_profile=night`

## Commands from Home Assistant
With `command_entity`, WallPanel can be controlled from Home Assistant, for example with buttons on a card shown over the screensaver.
WallPanel watches the state of the `input_text` entity and executes the command when the state changes.
The state at load time is not executed.
Restoring the same value after a reconnect or a temporary `unknown` or `unavailable` state does not execute it again.

The state has the format `<command>` or `<command>|<anything>`.
Add a changing value like a timestamp after the `|`, so that the same command can be sent several times in a row.

| Command        | Description                                                         |
| -------------- | ------------------------------------------------------------------- |
| `next`         | Show the next media item, the display time starts again.            |
| `previous`     | Show the previous media item, the display time starts again.        |
| `pause`        | Pause the slideshow.                                                |
| `resume`       | Resume the slideshow.                                               |
| `toggle_pause` | Pause or resume the slideshow.                                      |
| `start`        | Start the screensaver.                                              |
| `stop`         | Stop the screensaver.                                               |

Commands are only executed if WallPanel is active on the device, all commands except `start` only while the screensaver is running.
Every device with the same `command_entity` executes the command, use a [device profile](configuration.md#profiles) to use different entities per device.

!!! note
    WallPanel can't subscribe to custom events, as Home Assistant only allows administrators to subscribe to them.
    This is why an entity is used for the commands.

Example:
```yaml
input_text:
  wallpanel_command:
    name: WallPanel command
    max: 255

script:
  wallpanel_next:
    sequence:
      - action: input_text.set_value
        target:
          entity_id: input_text.wallpanel_command
        data:
          value: "next|{{ now().timestamp() }}"
```

```yaml
wallpanel:
  command_entity: input_text.wallpanel_command
```

## Configuration from an entity attribute
With `config_entity`, configuration options can be changed from Home Assistant without changing the dashboard.
The `wallpanel` attribute of the entity must be a dictionary of configuration options,
it is applied after all profiles and URL query parameters.
The configuration is updated whenever the attribute changes.
If the entity or the attribute does not exist, or the attribute is not a dictionary, it is ignored.
The options `profile`, `profiles`, `profile_entity` and `config_entity` can't be set this way.

A template sensor can provide the attribute, for example:
```yaml
template:
  - sensor:
      - name: WallPanel config
        state: "{{ states('input_select.wallpanel_album') }}"
        attributes:
          wallpanel: >
            {{ {"photoprism_album_names": [states('input_select.wallpanel_album')]} }}
```

```yaml
wallpanel:
  config_entity: sensor.wallpanel_config
```

`config_entity` and `profile_entity` can refer to the same entity, the profile is selected by the state
and the attribute adjusts the configuration of the selected profile.

## Enable WallPanel on specific Views
To enable WallPanel only on specific views, use the `enabled_on_views` configuration option.

This option accepts a list of view paths where WallPanel should be active. You can find the path in your dashboard’s YAML configuration or directly from the browser URL.

For example, in the URL below, the path of the view is `1`:

```
https://hass:8123/dashboard-test/1
```

If you leave the list empty, WallPanel will be enabled on all views by default.
