## MODIFIED Requirements

### Requirement: Reservation settings of a common space
The system SHALL let callers with permission to manage spaces mark a common space as requiring reservation, with the scope guests or everyone and its time rules: by hours or days, a maximum of 1 to 24 hours or 1 to 30 days and, by hours, a schedule in whole hours that may cross midnight; SHALL let them clear it, and SHALL reject it for a space that is not common or with invalid rules.

#### Scenario: Party room for everyone
- **WHEN** an administrator marks the party room, a common space, as requiring reservation for everyone
- **THEN** the space shows that it requires reservation with the scope everyone

#### Scenario: Space that is not common
- **WHEN** an administrator marks unit 5B as requiring reservation
- **THEN** the system responds with HTTP 400 and nothing changes

#### Scenario: Stop requiring reservation
- **WHEN** an administrator clears the reservation requirement of a space with approved reservations
- **THEN** the space no longer requires reservation and the approved reservations keep their access until they end

#### Scenario: Time rules
- **WHEN** an administrator sets the party room by hours, with a maximum of 8, from 10:00 to 02:00
- **THEN** the space shows those rules

#### Scenario: Invalid rules
- **WHEN** an administrator sets a maximum of 30 hours, or a schedule by hours without its end
- **THEN** the system responds with HTTP 400 and nothing changes
