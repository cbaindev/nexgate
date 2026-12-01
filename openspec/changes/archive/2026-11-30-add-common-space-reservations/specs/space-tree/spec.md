## ADDED Requirements

### Requirement: Reservation settings of a common space
The system SHALL let callers with permission to manage spaces mark a common space as requiring reservation, with the scope guests or everyone, and clear it, and SHALL reject it for a space that is not common.

#### Scenario: Party room for everyone
- **WHEN** an administrator marks the party room, a common space, as requiring reservation for everyone
- **THEN** the space shows that it requires reservation with the scope everyone

#### Scenario: Space that is not common
- **WHEN** an administrator marks unit 5B as requiring reservation
- **THEN** the system responds with HTTP 400 and nothing changes

#### Scenario: Stop requiring reservation
- **WHEN** an administrator clears the reservation requirement of a space with approved reservations
- **THEN** the space no longer requires reservation and the approved reservations keep their access until they end
