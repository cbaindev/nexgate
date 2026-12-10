## ADDED Requirements

### Requirement: Operation log screen
The web application SHALL offer, in the organization area, the screen "Registro de operaciones" to every member of the active organization, SHALL show administrators all the operations of the organization and any other member only its own under the title "Tus operaciones", with filters by user, period, site, element type and action, and SHALL show for each entry the previous and new values of its changed fields.

#### Scenario: Administrator filters by user
- **WHEN** an administrator opens the operation log and filters by a guard and the last week
- **THEN** the screen lists the operations of that guard with instant, site, element, action and result, from the newest

#### Scenario: Detail of a change
- **WHEN** the administrator opens the entry of the rename of "Cocheras"
- **THEN** the screen shows the name before "Cocheras" and after "Estacionamiento"

#### Scenario: Correction of a person
- **WHEN** the administrator opens the entry of the correction of a person record
- **THEN** the screen lists the names of the changed fields without values

#### Scenario: Own operations
- **WHEN** a guard opens the operation log
- **THEN** the screen is titled "Tus operaciones", lists only the operations of the guard and offers no filter by user

#### Scenario: Retention
- **WHEN** an administrator changes the retention to 730 days
- **THEN** the screen shows the new retention, and a value outside 30 to 3650 days is marked next to the field

### Requirement: System log screen
The web application SHALL show the platform section to platform operators with the screen "Log de sistema", which lists the system entries with level, instant, process, category, message and reference code, filters them by level, period and reference code, and shows the exception of an entry in its detail.

#### Scenario: Find an error by its reference code
- **WHEN** a platform operator pastes in the filter the reference code that a user copied from "Ocurrió un error inesperado"
- **THEN** the screen lists the entries of that request and the detail shows the exception

#### Scenario: Filter by level
- **WHEN** a platform operator filters by the level error
- **THEN** the screen lists only errors

#### Scenario: Not a platform operator
- **WHEN** an administrator of an organization opens the system log by address
- **THEN** the application shows that the user has no permission for that section and requests no data of it
