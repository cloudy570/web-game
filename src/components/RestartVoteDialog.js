import React from 'react';

const RestartVoteDialog = ({ voteData, onVoteYes, onVoteNo }) => {
  return (
    <div className="restart-vote-dialog">
      <div className="vote-content">
        <h3>🔄 Restart Game Request</h3>
        <p><strong>{voteData.requestedBy}</strong> wants to restart the game</p>
        <p>Votes: {voteData.currentVotes}/{voteData.votesNeeded} (of {voteData.totalPlayers || voteData.votesNeeded * 2} players)</p>
        <p>Voters: {voteData.voters.join(', ')}</p>
        <div className="vote-buttons">
          <button className="vote-button vote-yes" onClick={onVoteYes}>
            Vote Yes
          </button>
          <button className="vote-button vote-no" onClick={onVoteNo}>
            Vote No
          </button>
        </div>
      </div>
    </div>
  );
};

export default RestartVoteDialog;

